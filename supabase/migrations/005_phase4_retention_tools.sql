-- =============================================================================
-- Garage.co — Phase 4: CRM Retention Engine & Modular Extra Tools
-- =============================================================================
-- Idempotent migration: safe to run multiple times in Supabase SQL Editor.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. SCHEMA ENHANCEMENTS & NEW TABLES
-- -----------------------------------------------------------------------------

ALTER TABLE public.garages
  ADD COLUMN IF NOT EXISTS auto_whatsapp_settings jsonb NOT NULL
  DEFAULT '{"service_reminders": true, "doc_reminders": true, "post_service_feedback": true}'::jsonb;

-- 1a. reminder_logs (tracks sent nudges & prevents duplicate spam per IST day)
CREATE TABLE IF NOT EXISTS public.reminder_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  garage_id uuid NOT NULL REFERENCES public.garages(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  vehicle_id uuid REFERENCES public.vehicles(id) ON DELETE SET NULL,
  reminder_type text NOT NULL CHECK (
    reminder_type IN (
      'service_due',
      'insurance_expiry',
      'puc_expiry',
      'warranty_expiry',
      'lost_customer',
      'post_service_feedback'
    )
  ),
  channel text NOT NULL CHECK (channel IN ('whatsapp_manual', 'whatsapp_auto')),
  status text NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'failed')),
  sent_date_ist date NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Kolkata')::date,
  sent_by uuid REFERENCES public.staff_users(id) ON DELETE SET NULL,
  message_preview text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reminder_logs_garage_id
  ON public.reminder_logs(garage_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_reminder_logs_unique_ist_day
  ON public.reminder_logs (
    garage_id,
    customer_id,
    COALESCE(vehicle_id, '00000000-0000-0000-0000-000000000000'::uuid),
    reminder_type,
    sent_date_ist
  );

-- 1b. sublet_jobs (outsourced work: lathe, denting/painting, AC gas, alignment)
CREATE TABLE IF NOT EXISTS public.sublet_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  garage_id uuid NOT NULL REFERENCES public.garages(id) ON DELETE CASCADE,
  job_card_id uuid REFERENCES public.job_cards(id) ON DELETE SET NULL,
  partner_name text NOT NULL,
  partner_phone text,
  description text NOT NULL,
  customer_price numeric NOT NULL DEFAULT 0 CHECK (customer_price >= 0),
  status text NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'received', 'billed')),
  sent_at timestamptz NOT NULL DEFAULT now(),
  received_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sublet_jobs_garage_id
  ON public.sublet_jobs(garage_id);

-- 1c. sublet_job_costs (STRICTLY OWNER-ONLY TABLE)
CREATE TABLE IF NOT EXISTS public.sublet_job_costs (
  sublet_job_id uuid PRIMARY KEY REFERENCES public.sublet_jobs(id) ON DELETE CASCADE,
  garage_id uuid NOT NULL REFERENCES public.garages(id) ON DELETE CASCADE,
  vendor_id uuid REFERENCES public.vendors(id) ON DELETE SET NULL,
  vendor_cost numeric NOT NULL DEFAULT 0 CHECK (vendor_cost >= 0),
  is_paid_to_vendor boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sublet_job_costs_garage_id
  ON public.sublet_job_costs(garage_id);

-- 1d. mechanic_payouts (STRICTLY OWNER-ONLY TABLE)
CREATE TABLE IF NOT EXISTS public.mechanic_payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  garage_id uuid NOT NULL REFERENCES public.garages(id) ON DELETE CASCADE,
  mechanic_id uuid NOT NULL REFERENCES public.staff_users(id) ON DELETE CASCADE,
  amount numeric NOT NULL CHECK (amount > 0),
  payment_mode text NOT NULL CHECK (payment_mode IN ('cash', 'upi', 'bank')),
  notes text,
  paid_by uuid REFERENCES public.staff_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mechanic_payouts_garage_id
  ON public.mechanic_payouts(garage_id);

-- -----------------------------------------------------------------------------
-- 2. STRICT RLS POLICIES ON PHASE 4 TABLES & PETTY EXPENSES
-- -----------------------------------------------------------------------------

ALTER TABLE public.reminder_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sublet_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sublet_job_costs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mechanic_payouts ENABLE ROW LEVEL SECURITY;

-- reminder_logs: SELECT/INSERT for owner & billing; DELETE for owner only; mechanics ZERO access
DROP POLICY IF EXISTS "reminder_logs_select_office" ON public.reminder_logs;
DROP POLICY IF EXISTS "reminder_logs_insert_office" ON public.reminder_logs;
DROP POLICY IF EXISTS "reminder_logs_delete_owner" ON public.reminder_logs;

CREATE POLICY "reminder_logs_select_office"
  ON public.reminder_logs FOR SELECT
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  );

CREATE POLICY "reminder_logs_insert_office"
  ON public.reminder_logs FOR INSERT
  TO authenticated
  WITH CHECK (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  );

CREATE POLICY "reminder_logs_delete_owner"
  ON public.reminder_logs FOR DELETE
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() = 'owner'
  );

-- sublet_jobs: SELECT/INSERT/UPDATE for owner & billing; DELETE for owner only; mechanics ZERO access
DROP POLICY IF EXISTS "sublet_jobs_select_office" ON public.sublet_jobs;
DROP POLICY IF EXISTS "sublet_jobs_insert_office" ON public.sublet_jobs;
DROP POLICY IF EXISTS "sublet_jobs_update_office" ON public.sublet_jobs;
DROP POLICY IF EXISTS "sublet_jobs_delete_owner" ON public.sublet_jobs;

CREATE POLICY "sublet_jobs_select_office"
  ON public.sublet_jobs FOR SELECT
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  );

CREATE POLICY "sublet_jobs_insert_office"
  ON public.sublet_jobs FOR INSERT
  TO authenticated
  WITH CHECK (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  );

CREATE POLICY "sublet_jobs_update_office"
  ON public.sublet_jobs FOR UPDATE
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  )
  WITH CHECK (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  );

CREATE POLICY "sublet_jobs_delete_owner"
  ON public.sublet_jobs FOR DELETE
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() = 'owner'
  );

-- sublet_job_costs: STRICTLY OWNER ONLY
DROP POLICY IF EXISTS "sublet_job_costs_owner_all" ON public.sublet_job_costs;

CREATE POLICY "sublet_job_costs_owner_all"
  ON public.sublet_job_costs FOR ALL
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() = 'owner'
  )
  WITH CHECK (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() = 'owner'
  );

-- mechanic_payouts: STRICTLY OWNER ONLY
DROP POLICY IF EXISTS "mechanic_payouts_owner_all" ON public.mechanic_payouts;

CREATE POLICY "mechanic_payouts_owner_all"
  ON public.mechanic_payouts FOR ALL
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() = 'owner'
  )
  WITH CHECK (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() = 'owner'
  );

-- petty_expenses: verify strict owner full access; billing own logged_by only; mechanics ZERO access
DROP POLICY IF EXISTS "petty_expenses_select_restricted" ON public.petty_expenses;
DROP POLICY IF EXISTS "petty_expenses_insert_office" ON public.petty_expenses;
DROP POLICY IF EXISTS "petty_expenses_update_restricted" ON public.petty_expenses;
DROP POLICY IF EXISTS "petty_expenses_delete_restricted" ON public.petty_expenses;

CREATE POLICY "petty_expenses_select_restricted"
  ON public.petty_expenses FOR SELECT
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND (
      public.get_my_role() = 'owner'
      OR (public.get_my_role() = 'billing' AND logged_by = public.get_my_staff_id())
    )
  );

CREATE POLICY "petty_expenses_insert_office"
  ON public.petty_expenses FOR INSERT
  TO authenticated
  WITH CHECK (
    garage_id = public.get_my_garage_id()
    AND (
      public.get_my_role() = 'owner'
      OR (public.get_my_role() = 'billing' AND logged_by = public.get_my_staff_id())
    )
  );

CREATE POLICY "petty_expenses_update_restricted"
  ON public.petty_expenses FOR UPDATE
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND (
      public.get_my_role() = 'owner'
      OR (public.get_my_role() = 'billing' AND logged_by = public.get_my_staff_id())
    )
  )
  WITH CHECK (
    garage_id = public.get_my_garage_id()
    AND (
      public.get_my_role() = 'owner'
      OR (public.get_my_role() = 'billing' AND logged_by = public.get_my_staff_id())
    )
  );

CREATE POLICY "petty_expenses_delete_restricted"
  ON public.petty_expenses FOR DELETE
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND (
      public.get_my_role() = 'owner'
      OR (public.get_my_role() = 'billing' AND logged_by = public.get_my_staff_id())
    )
  );

-- -----------------------------------------------------------------------------
-- 3. ATOMIC POSTGRESQL RPC FUNCTIONS
-- -----------------------------------------------------------------------------

-- 3a. create_sublet_job
CREATE OR REPLACE FUNCTION public.create_sublet_job(
  p_job_card_id uuid,
  p_partner_name text,
  p_partner_phone text,
  p_description text,
  p_customer_price numeric,
  p_vendor_id uuid DEFAULT NULL,
  p_vendor_cost numeric DEFAULT 0
)
RETURNS public.sublet_jobs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_garage_id uuid := public.get_my_garage_id();
  v_role text := public.get_my_role();
  v_staff_id uuid := public.get_my_staff_id();
  v_clean_partner text := trim(coalesce(p_partner_name, ''));
  v_clean_desc text := trim(coalesce(p_description, ''));
  v_clean_phone text := NULLIF(trim(coalesce(p_partner_phone, '')), '');
  v_sublet public.sublet_jobs;
  v_cost numeric := GREATEST(COALESCE(p_vendor_cost, 0), 0);
BEGIN
  IF v_garage_id IS NULL OR v_staff_id IS NULL OR v_role NOT IN ('owner', 'billing') THEN
    RAISE EXCEPTION 'Only active owner or billing staff can create sublet jobs.';
  END IF;

  IF length(v_clean_partner) < 2 THEN
    RAISE EXCEPTION 'Partner name must be at least 2 characters.';
  END IF;

  IF length(v_clean_desc) < 2 THEN
    RAISE EXCEPTION 'Work description must be at least 2 characters.';
  END IF;

  IF p_customer_price IS NULL OR p_customer_price < 0 THEN
    RAISE EXCEPTION 'Customer price must be 0 or greater.';
  END IF;

  IF p_job_card_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.job_cards WHERE id = p_job_card_id AND garage_id = v_garage_id
    ) THEN
      RAISE EXCEPTION 'Linked job card not found in your garage.';
    END IF;
  END IF;

  IF p_vendor_id IS NOT NULL AND v_role = 'owner' THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.vendors WHERE id = p_vendor_id AND garage_id = v_garage_id
    ) THEN
      RAISE EXCEPTION 'Selected sublet vendor not found in your garage.';
    END IF;
  END IF;

  INSERT INTO public.sublet_jobs (
    garage_id,
    job_card_id,
    partner_name,
    partner_phone,
    description,
    customer_price,
    status
  )
  VALUES (
    v_garage_id,
    p_job_card_id,
    v_clean_partner,
    v_clean_phone,
    v_clean_desc,
    p_customer_price,
    'sent'
  )
  RETURNING * INTO v_sublet;

  IF v_role = 'owner' THEN
    INSERT INTO public.sublet_job_costs (
      sublet_job_id,
      garage_id,
      vendor_id,
      vendor_cost,
      is_paid_to_vendor
    )
    VALUES (
      v_sublet.id,
      v_garage_id,
      p_vendor_id,
      v_cost,
      false
    );

    IF p_vendor_id IS NOT NULL AND v_cost > 0 THEN
      UPDATE public.vendors
      SET pending_payable = pending_payable + v_cost
      WHERE id = p_vendor_id AND garage_id = v_garage_id;
    END IF;
  ELSE
    INSERT INTO public.sublet_job_costs (
      sublet_job_id,
      garage_id,
      vendor_id,
      vendor_cost,
      is_paid_to_vendor
    )
    VALUES (
      v_sublet.id,
      v_garage_id,
      NULL,
      0,
      false
    );
  END IF;

  INSERT INTO public.activity_logs (garage_id, staff_id, action, metadata)
  VALUES (
    v_garage_id,
    v_staff_id,
    'Created sublet job: ' || v_clean_desc,
    jsonb_build_object(
      'sublet_job_id', v_sublet.id,
      'partner_name', v_clean_partner,
      'customer_price', p_customer_price
    )
  );

  RETURN v_sublet;
END;
$$;

-- 3b. get_owner_cashbox_summary (Owner-only IST date cashbox breakdown)
CREATE OR REPLACE FUNCTION public.get_owner_cashbox_summary(
  p_date_ist date DEFAULT (now() AT TIME ZONE 'Asia/Kolkata')::date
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
  v_target_date date := COALESCE(p_date_ist, (now() AT TIME ZONE 'Asia/Kolkata')::date);
  v_cash_invoices numeric := 0;
  v_cash_khata numeric := 0;
  v_upi_card_invoices numeric := 0;
  v_upi_card_khata numeric := 0;
  v_upi_card_collection numeric := 0;
  v_petty_expenses numeric := 0;
  v_actual_cash numeric := 0;
BEGIN
  IF v_garage_id IS NULL OR v_role <> 'owner' THEN
    RAISE EXCEPTION 'Only the garage owner can access cashbox summaries.';
  END IF;

  SELECT COALESCE(SUM(paid_amount), 0)
  INTO v_cash_invoices
  FROM public.invoices
  WHERE garage_id = v_garage_id
    AND payment_mode = 'cash'
    AND (created_at AT TIME ZONE 'Asia/Kolkata')::date = v_target_date;

  SELECT COALESCE(SUM(amount), 0)
  INTO v_cash_khata
  FROM public.khata_payments
  WHERE garage_id = v_garage_id
    AND payment_mode = 'cash'
    AND (created_at AT TIME ZONE 'Asia/Kolkata')::date = v_target_date;

  SELECT COALESCE(SUM(paid_amount), 0)
  INTO v_upi_card_invoices
  FROM public.invoices
  WHERE garage_id = v_garage_id
    AND payment_mode IN ('upi', 'card')
    AND (created_at AT TIME ZONE 'Asia/Kolkata')::date = v_target_date;

  SELECT COALESCE(SUM(amount), 0)
  INTO v_upi_card_khata
  FROM public.khata_payments
  WHERE garage_id = v_garage_id
    AND payment_mode IN ('upi', 'card')
    AND (created_at AT TIME ZONE 'Asia/Kolkata')::date = v_target_date;

  v_upi_card_collection := COALESCE(v_upi_card_invoices, 0) + COALESCE(v_upi_card_khata, 0);

  SELECT COALESCE(SUM(amount), 0)
  INTO v_petty_expenses
  FROM public.petty_expenses
  WHERE garage_id = v_garage_id
    AND (created_at AT TIME ZONE 'Asia/Kolkata')::date = v_target_date;

  v_actual_cash := (COALESCE(v_cash_invoices, 0) + COALESCE(v_cash_khata, 0)) - COALESCE(v_petty_expenses, 0);

  RETURN jsonb_build_object(
    'cash_invoices', COALESCE(v_cash_invoices, 0),
    'cash_khata', COALESCE(v_cash_khata, 0),
    'upi_card_collection', COALESCE(v_upi_card_collection, 0),
    'petty_expenses_total', COALESCE(v_petty_expenses, 0),
    'actual_cash_in_drawer', COALESCE(v_actual_cash, 0)
  );
END;
$$;

-- 3c. get_mechanic_commission_report (Owner-only)
CREATE OR REPLACE FUNCTION public.get_mechanic_commission_report(
  p_start_date date,
  p_end_date date
)
RETURNS TABLE (
  mechanic_id uuid,
  mechanic_name text,
  commission_rate numeric,
  completed_jobs_count bigint,
  total_labor_generated numeric,
  commission_earned numeric,
  total_paid numeric
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_garage_id uuid := public.get_my_garage_id();
  v_role text := public.get_my_role();
  v_start date := COALESCE(p_start_date, (now() AT TIME ZONE 'Asia/Kolkata')::date - 30);
  v_end date := COALESCE(p_end_date, (now() AT TIME ZONE 'Asia/Kolkata')::date);
BEGIN
  IF v_garage_id IS NULL OR v_role <> 'owner' THEN
    RAISE EXCEPTION 'Only the garage owner can access commission reports.';
  END IF;

  IF v_start > v_end THEN
    RAISE EXCEPTION 'Start date cannot be after end date.';
  END IF;

  RETURN QUERY
  WITH delivered_jobs AS (
    SELECT
      jc.id AS job_id,
      jc.assigned_mechanic_id,
      COALESCE(inv.labor_total, 0) AS labor_total
    FROM public.job_cards jc
    LEFT JOIN public.invoices inv
      ON inv.job_card_id = jc.id
      AND inv.garage_id = v_garage_id
    WHERE jc.garage_id = v_garage_id
      AND jc.status = 'delivered'
      AND jc.assigned_mechanic_id IS NOT NULL
      AND (COALESCE(jc.completed_at, jc.created_at) AT TIME ZONE 'Asia/Kolkata')::date BETWEEN v_start AND v_end
  ),
  job_agg AS (
    SELECT
      dj.assigned_mechanic_id AS mech_id,
      COUNT(*)::bigint AS jobs_count,
      COALESCE(SUM(dj.labor_total), 0)::numeric AS labor_sum
    FROM delivered_jobs dj
    GROUP BY dj.assigned_mechanic_id
  ),
  payout_agg AS (
    SELECT
      mp.mechanic_id AS mech_id,
      COALESCE(SUM(mp.amount), 0)::numeric AS paid_sum
    FROM public.mechanic_payouts mp
    WHERE mp.garage_id = v_garage_id
      AND (mp.created_at AT TIME ZONE 'Asia/Kolkata')::date BETWEEN v_start AND v_end
    GROUP BY mp.mechanic_id
  )
  SELECT
    su.id AS mechanic_id,
    su.name AS mechanic_name,
    COALESCE(su.commission_rate, 0) AS commission_rate,
    COALESCE(ja.jobs_count, 0)::bigint AS completed_jobs_count,
    COALESCE(ja.labor_sum, 0)::numeric AS total_labor_generated,
    ROUND(COALESCE(ja.labor_sum, 0) * COALESCE(su.commission_rate, 0) / 100.0, 2)::numeric AS commission_earned,
    COALESCE(pa.paid_sum, 0)::numeric AS total_paid
  FROM public.staff_users su
  LEFT JOIN job_agg ja ON ja.mech_id = su.id
  LEFT JOIN payout_agg pa ON pa.mech_id = su.id
  WHERE su.garage_id = v_garage_id
    AND su.role = 'mechanic'
    AND su.is_active = true
  ORDER BY su.name ASC;
END;
$$;

-- -----------------------------------------------------------------------------
-- 4. EXPLICIT GRANTS & POSTGREST SCHEMA RELOAD
-- -----------------------------------------------------------------------------

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated, service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.create_sublet_job(uuid, text, text, text, numeric, uuid, numeric) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_sublet_job(uuid, text, text, text, numeric, uuid, numeric) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_owner_cashbox_summary(date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_owner_cashbox_summary(date) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_mechanic_commission_report(date, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_mechanic_commission_report(date, date) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
