-- =============================================================================
-- Garage.co — v2.1 Migration: Collections & Profit Ledger, Job Card Live Timer,
-- Delay Controls, and Customer Web Push Subscriptions
-- Safe to run multiple times (idempotent).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. JOB CARD LIVE TIMER & DELAY COLUMNS
-- -----------------------------------------------------------------------------

ALTER TABLE public.job_cards
  ADD COLUMN IF NOT EXISTS service_preset text,
  ADD COLUMN IF NOT EXISTS estimated_duration_mins int,
  ADD COLUMN IF NOT EXISTS work_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS estimated_completion_at timestamptz,
  ADD COLUMN IF NOT EXISTS is_delayed boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS delay_notified_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_job_cards_garage_status
  ON public.job_cards (garage_id, status);

-- -----------------------------------------------------------------------------
-- 2. AUTOMATIC TIMER TRIGGER ON job_cards (Owner, Billing & Mechanic RPCs)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.handle_job_card_timer()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'in_progress' AND OLD.status IS DISTINCT FROM 'in_progress' THEN
    NEW.work_started_at := COALESCE(NEW.work_started_at, now());
    IF NEW.estimated_duration_mins IS NOT NULL AND NEW.estimated_duration_mins > 0 THEN
      NEW.estimated_completion_at := COALESCE(
        NEW.estimated_completion_at,
        NEW.work_started_at + make_interval(mins => NEW.estimated_duration_mins)
      );
    END IF;
  END IF;

  IF NEW.status = 'ready' AND OLD.status IS DISTINCT FROM 'ready' THEN
    NEW.completed_at := COALESCE(NEW.completed_at, now());
    NEW.is_delayed := false;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_job_card_timer ON public.job_cards;
CREATE TRIGGER trg_job_card_timer
  BEFORE UPDATE ON public.job_cards
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_job_card_timer();

-- -----------------------------------------------------------------------------
-- 3. CUSTOMER WEB PUSH SUBSCRIPTIONS (Zero anon RLS exposure)
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.customer_push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  garage_id uuid NOT NULL REFERENCES public.garages(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  endpoint text NOT NULL,
  p256dh text NOT NULL,
  auth text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_customer_push_subs_garage_customer
  ON public.customer_push_subscriptions (garage_id, customer_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_customer_push_subs_unique
  ON public.customer_push_subscriptions (garage_id, customer_id, endpoint);

ALTER TABLE public.customer_push_subscriptions ENABLE ROW LEVEL SECURITY;

-- Strict staff-only read/delete within own garage if ever inspected; zero anon access.
DROP POLICY IF EXISTS "customer_push_subs_owner_read" ON public.customer_push_subscriptions;
CREATE POLICY "customer_push_subs_owner_read"
  ON public.customer_push_subscriptions FOR SELECT
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  );

-- -----------------------------------------------------------------------------
-- 4. EXTEND JOB ETA RPC (Owner, Billing, or Assigned Mechanic)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.extend_job_eta(
  p_job_card_id uuid,
  p_extra_mins int DEFAULT 30,
  p_mark_delayed boolean DEFAULT true
)
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_garage_id uuid := public.get_my_garage_id();
  v_role text := public.get_my_role();
  v_staff_id uuid := public.get_my_staff_id();
  v_assigned_mech uuid;
  v_new_eta timestamptz;
  v_safe_extra int := GREATEST(COALESCE(p_extra_mins, 0), 0);
BEGIN
  IF v_garage_id IS NULL OR v_staff_id IS NULL OR v_role NOT IN ('owner', 'billing', 'mechanic') THEN
    RAISE EXCEPTION 'Authentication and active garage membership required.';
  END IF;

  SELECT assigned_mechanic_id
  INTO v_assigned_mech
  FROM public.job_cards
  WHERE id = p_job_card_id
    AND garage_id = v_garage_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Job card not found in your garage.';
  END IF;

  IF v_role = 'mechanic' AND v_assigned_mech IS DISTINCT FROM v_staff_id THEN
    RAISE EXCEPTION 'Mechanics can only update ETA on assigned job cards.';
  END IF;

  UPDATE public.job_cards
  SET
    estimated_completion_at = COALESCE(estimated_completion_at, now()) + make_interval(mins => v_safe_extra),
    is_delayed = COALESCE(p_mark_delayed, true),
    delay_notified_at = CASE WHEN COALESCE(p_mark_delayed, true) THEN now() ELSE delay_notified_at END
  WHERE id = p_job_card_id
    AND garage_id = v_garage_id
  RETURNING estimated_completion_at INTO v_new_eta;

  INSERT INTO public.activity_logs (garage_id, staff_id, action, metadata)
  VALUES (
    v_garage_id,
    v_staff_id,
    CASE WHEN COALESCE(p_mark_delayed, true) THEN 'Marked job delayed / extended ETA' ELSE 'Extended job ETA' END,
    jsonb_build_object(
      'job_card_id', p_job_card_id,
      'extra_mins', v_safe_extra,
      'new_eta', v_new_eta
    )
  );

  RETURN v_new_eta;
END;
$$;

-- -----------------------------------------------------------------------------
-- 5. OWNER-ONLY COLLECTIONS, EXPENSES & REAL PROFIT REPORT RPC (IST)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.get_owner_collections_report(
  p_start_date date,
  p_end_date date
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_garage_id uuid := public.get_my_garage_id();
  v_role text := public.get_my_role();
  v_start date := COALESCE(p_start_date, (now() AT TIME ZONE 'Asia/Kolkata')::date);
  v_end date := COALESCE(p_end_date, (now() AT TIME ZONE 'Asia/Kolkata')::date);

  v_inv_paid numeric := 0;
  v_khata_paid numeric := 0;
  v_total_collection numeric := 0;

  v_cash_inv numeric := 0;
  v_cash_khata numeric := 0;
  v_cash_collection numeric := 0;

  v_upi_inv numeric := 0;
  v_upi_khata numeric := 0;
  v_upi_collection numeric := 0;

  v_card_inv numeric := 0;
  v_card_khata numeric := 0;
  v_card_collection numeric := 0;

  v_revenue_excl_gst numeric := 0;
  v_parts_buying_cost numeric := 0;
  v_petty_expenses_total numeric := 0;
  v_sublet_vendor_cost numeric := 0;
  v_mechanic_payouts_total numeric := 0;
  v_total_expenses numeric := 0;
  v_net_real_profit numeric := 0;

  v_pending_receivables numeric := 0;
  v_pending_payables numeric := 0;
  v_ledger jsonb := '[]'::jsonb;
BEGIN
  IF v_garage_id IS NULL OR v_role <> 'owner' THEN
    RAISE EXCEPTION 'Only the garage owner can access collections and profit reports.';
  END IF;

  IF v_start > v_end THEN
    RAISE EXCEPTION 'Start date cannot be after end date.';
  END IF;

  -- Invoices collection & revenue (Excl. GST)
  SELECT
    COALESCE(SUM(paid_amount), 0),
    COALESCE(SUM(CASE WHEN payment_mode = 'cash' THEN paid_amount ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN payment_mode = 'upi' THEN paid_amount ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN payment_mode = 'card' THEN paid_amount ELSE 0 END), 0),
    COALESCE(SUM(grand_total - tax_amount), 0)
  INTO
    v_inv_paid,
    v_cash_inv,
    v_upi_inv,
    v_card_inv,
    v_revenue_excl_gst
  FROM public.invoices
  WHERE garage_id = v_garage_id
    AND (created_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN v_start AND v_end;

  -- Khata customer due payments
  SELECT
    COALESCE(SUM(amount), 0),
    COALESCE(SUM(CASE WHEN payment_mode = 'cash' THEN amount ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN payment_mode = 'upi' THEN amount ELSE 0 END), 0),
    COALESCE(SUM(CASE WHEN payment_mode = 'card' THEN amount ELSE 0 END), 0)
  INTO
    v_khata_paid,
    v_cash_khata,
    v_upi_khata,
    v_card_khata
  FROM public.khata_payments
  WHERE garage_id = v_garage_id
    AND (created_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN v_start AND v_end;

  v_total_collection := COALESCE(v_inv_paid, 0) + COALESCE(v_khata_paid, 0);
  v_cash_collection := COALESCE(v_cash_inv, 0) + COALESCE(v_cash_khata, 0);
  v_upi_collection := COALESCE(v_upi_inv, 0) + COALESCE(v_upi_khata, 0);
  v_card_collection := COALESCE(v_card_inv, 0) + COALESCE(v_card_khata, 0);

  -- Parts buying COGS (joined strictly to invoices in range)
  SELECT COALESCE(SUM(iic.buying_price_snapshot * ii.qty), 0)
  INTO v_parts_buying_cost
  FROM public.invoice_item_costs iic
  JOIN public.invoice_items ii ON ii.id = iic.invoice_item_id
  JOIN public.invoices inv ON inv.id = ii.invoice_id
  WHERE inv.garage_id = v_garage_id
    AND iic.garage_id = v_garage_id
    AND (inv.created_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN v_start AND v_end;

  -- Petty cash expenses
  SELECT COALESCE(SUM(amount), 0)
  INTO v_petty_expenses_total
  FROM public.petty_expenses
  WHERE garage_id = v_garage_id
    AND (created_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN v_start AND v_end;

  -- Sublet vendor costs (joined strictly to sublet_jobs in range)
  SELECT COALESCE(SUM(sjc.vendor_cost), 0)
  INTO v_sublet_vendor_cost
  FROM public.sublet_job_costs sjc
  JOIN public.sublet_jobs sj ON sj.id = sjc.sublet_job_id
  WHERE sj.garage_id = v_garage_id
    AND sjc.garage_id = v_garage_id
    AND (sj.created_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN v_start AND v_end;

  -- Mechanic commission payouts
  SELECT COALESCE(SUM(amount), 0)
  INTO v_mechanic_payouts_total
  FROM public.mechanic_payouts
  WHERE garage_id = v_garage_id
    AND (created_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN v_start AND v_end;

  v_total_expenses :=
    COALESCE(v_parts_buying_cost, 0) +
    COALESCE(v_petty_expenses_total, 0) +
    COALESCE(v_sublet_vendor_cost, 0) +
    COALESCE(v_mechanic_payouts_total, 0);

  v_net_real_profit := COALESCE(v_revenue_excl_gst, 0) - COALESCE(v_total_expenses, 0);

  -- Current Khata receivables & vendor payables
  SELECT COALESCE(SUM(pending_dues), 0)
  INTO v_pending_receivables
  FROM public.customers
  WHERE garage_id = v_garage_id
    AND pending_dues > 0;

  SELECT COALESCE(SUM(pending_payable), 0)
  INTO v_pending_payables
  FROM public.vendors
  WHERE garage_id = v_garage_id
    AND pending_payable > 0;

  -- Unified inflow / outflow ledger (up to 200 recent entries in range)
  WITH combined AS (
    SELECT
      inv.id::text AS id,
      to_char(inv.created_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') AS date_ist,
      inv.created_at AS sort_ts,
      'invoice'::text AS type,
      'Bill Collection'::text AS category,
      'Invoice ' || inv.invoice_number || COALESCE(' — ' || c.name, '') AS description,
      inv.payment_mode AS payment_mode,
      COALESCE(inv.paid_amount, 0) AS amount,
      'in'::text AS direction
    FROM public.invoices inv
    LEFT JOIN public.customers c ON c.id = inv.customer_id
    WHERE inv.garage_id = v_garage_id
      AND COALESCE(inv.paid_amount, 0) > 0
      AND (inv.created_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN v_start AND v_end

    UNION ALL

    SELECT
      kp.id::text AS id,
      to_char(kp.created_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') AS date_ist,
      kp.created_at AS sort_ts,
      'khata_payment'::text AS type,
      'Khata Recovery'::text AS category,
      'Khata payment — ' || COALESCE(c.name, 'Customer') || COALESCE(' (' || NULLIF(trim(kp.notes), '') || ')', '') AS description,
      kp.payment_mode AS payment_mode,
      COALESCE(kp.amount, 0) AS amount,
      'in'::text AS direction
    FROM public.khata_payments kp
    LEFT JOIN public.customers c ON c.id = kp.customer_id
    WHERE kp.garage_id = v_garage_id
      AND COALESCE(kp.amount, 0) > 0
      AND (kp.created_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN v_start AND v_end

    UNION ALL

    SELECT
      inv.id::text || ':cogs' AS id,
      to_char(inv.created_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') AS date_ist,
      inv.created_at AS sort_ts,
      'parts_cost'::text AS type,
      'Parts Cost (COGS)'::text AS category,
      'Parts buying cost — ' || inv.invoice_number AS description,
      'cogs'::text AS payment_mode,
      COALESCE(SUM(iic.buying_price_snapshot * ii.qty), 0) AS amount,
      'out'::text AS direction
    FROM public.invoice_item_costs iic
    JOIN public.invoice_items ii ON ii.id = iic.invoice_item_id
    JOIN public.invoices inv ON inv.id = ii.invoice_id
    WHERE inv.garage_id = v_garage_id
      AND iic.garage_id = v_garage_id
      AND (inv.created_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN v_start AND v_end
    GROUP BY inv.id, inv.created_at, inv.invoice_number
    HAVING COALESCE(SUM(iic.buying_price_snapshot * ii.qty), 0) > 0

    UNION ALL

    SELECT
      pe.id::text AS id,
      to_char(pe.created_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') AS date_ist,
      pe.created_at AS sort_ts,
      'petty_expense'::text AS type,
      'Petty Cash'::text AS category,
      pe.title AS description,
      'cash'::text AS payment_mode,
      COALESCE(pe.amount, 0) AS amount,
      'out'::text AS direction
    FROM public.petty_expenses pe
    WHERE pe.garage_id = v_garage_id
      AND COALESCE(pe.amount, 0) > 0
      AND (pe.created_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN v_start AND v_end

    UNION ALL

    SELECT
      sj.id::text || ':sublet' AS id,
      to_char(sj.created_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') AS date_ist,
      sj.created_at AS sort_ts,
      'sublet_cost'::text AS type,
      'Sublet Vendor'::text AS category,
      sj.partner_name || ' — ' || sj.description AS description,
      CASE WHEN sjc.is_paid_to_vendor THEN 'paid' ELSE 'payable' END AS payment_mode,
      COALESCE(sjc.vendor_cost, 0) AS amount,
      'out'::text AS direction
    FROM public.sublet_job_costs sjc
    JOIN public.sublet_jobs sj ON sj.id = sjc.sublet_job_id
    WHERE sj.garage_id = v_garage_id
      AND sjc.garage_id = v_garage_id
      AND COALESCE(sjc.vendor_cost, 0) > 0
      AND (sj.created_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN v_start AND v_end

    UNION ALL

    SELECT
      mp.id::text AS id,
      to_char(mp.created_at AT TIME ZONE 'Asia/Kolkata', 'YYYY-MM-DD') AS date_ist,
      mp.created_at AS sort_ts,
      'mechanic_payout'::text AS type,
      'Staff Payout'::text AS category,
      'Payout to ' || COALESCE(su.name, 'Mechanic') || COALESCE(' — ' || NULLIF(trim(mp.notes), ''), '') AS description,
      mp.payment_mode AS payment_mode,
      COALESCE(mp.amount, 0) AS amount,
      'out'::text AS direction
    FROM public.mechanic_payouts mp
    LEFT JOIN public.staff_users su ON su.id = mp.mechanic_id
    WHERE mp.garage_id = v_garage_id
      AND COALESCE(mp.amount, 0) > 0
      AND (mp.created_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN v_start AND v_end
  ),
  ordered AS (
    SELECT id, date_ist, type, category, description, payment_mode, amount, direction
    FROM combined
    ORDER BY sort_ts DESC
    LIMIT 200
  )
  SELECT COALESCE(jsonb_agg(to_jsonb(ordered)), '[]'::jsonb)
  INTO v_ledger
  FROM ordered;

  RETURN jsonb_build_object(
    'total_collection', v_total_collection,
    'cash_collection', v_cash_collection,
    'upi_collection', v_upi_collection,
    'card_collection', v_card_collection,
    'revenue_excl_gst', v_revenue_excl_gst,
    'parts_buying_cost', v_parts_buying_cost,
    'petty_expenses_total', v_petty_expenses_total,
    'sublet_vendor_cost', v_sublet_vendor_cost,
    'mechanic_payouts_total', v_mechanic_payouts_total,
    'total_expenses', v_total_expenses,
    'net_real_profit', v_net_real_profit,
    'pending_receivables', v_pending_receivables,
    'pending_payables', v_pending_payables,
    'ledger', v_ledger
  );
END;
$$;

-- -----------------------------------------------------------------------------
-- 6. EXPLICIT GRANTS & POSTGREST SCHEMA RELOAD
-- -----------------------------------------------------------------------------

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated, service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.extend_job_eta(uuid, int, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.extend_job_eta(uuid, int, boolean) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_owner_collections_report(date, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_owner_collections_report(date, date) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
