-- =============================================================================
-- Garage.co — Audit Fixes (Idempotent)
-- =============================================================================
-- Run once in Supabase SQL Editor to apply all security & integrity fixes
-- identified during the Phase 1–3 audit.
-- =============================================================================

-- 1. Ensure self-read on staff_users and garage read for active members
DROP POLICY IF EXISTS "staff_users_select_member" ON public.staff_users;
CREATE POLICY "staff_users_select_member"
  ON public.staff_users FOR SELECT
  TO authenticated
  USING (
    auth_user_id = auth.uid()
    OR garage_id = public.get_my_garage_id()
  );

DROP POLICY IF EXISTS "garages_select_member" ON public.garages;
CREATE POLICY "garages_select_member"
  ON public.garages FOR SELECT
  TO authenticated
  USING (
    id = public.get_my_garage_id()
    OR EXISTS (
      SELECT 1
      FROM public.staff_users su
      WHERE su.garage_id = garages.id
        AND su.auth_user_id = auth.uid()
        AND su.is_active = true
    )
  );

-- 2. Fix delete_invoice_and_restore so linked warranties are cleaned up and
--    linked job_cards revert from 'delivered' back to 'ready' (allowing re-billing).
CREATE OR REPLACE FUNCTION public.delete_invoice_and_restore(p_invoice_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_garage_id uuid := public.get_my_garage_id();
  v_role text := public.get_my_role();
  v_staff_id uuid := public.get_my_staff_id();
  v_inv public.invoices;
  v_item record;
  v_balance_due numeric;
BEGIN
  IF v_garage_id IS NULL OR v_staff_id IS NULL OR v_role <> 'owner' THEN
    RAISE EXCEPTION 'Only the garage owner can delete invoices.';
  END IF;

  SELECT *
  INTO v_inv
  FROM public.invoices
  WHERE id = p_invoice_id AND garage_id = v_garage_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invoice not found in your garage.';
  END IF;

  -- Restore stock for non-customer-provided parts
  FOR v_item IN
    SELECT part_id, qty, item_type, is_customer_provided
    FROM public.invoice_items
    WHERE invoice_id = p_invoice_id AND garage_id = v_garage_id
  LOOP
    IF v_item.item_type = 'part' AND NOT v_item.is_customer_provided AND v_item.part_id IS NOT NULL THEN
      UPDATE public.inventory_parts
      SET stock_qty = stock_qty + ceil(v_item.qty)::int
      WHERE id = v_item.part_id AND garage_id = v_garage_id;
    END IF;
  END LOOP;

  -- Reverse unpaid Khata dues if applicable
  v_balance_due := GREATEST(v_inv.grand_total - v_inv.paid_amount, 0);
  IF v_inv.customer_id IS NOT NULL AND v_balance_due > 0 THEN
    UPDATE public.customers
    SET pending_dues = GREATEST(pending_dues - v_balance_due, 0)
    WHERE id = v_inv.customer_id AND garage_id = v_garage_id;
  END IF;

  -- Remove warranties attached specifically to this deleted invoice
  DELETE FROM public.warranties
  WHERE invoice_id = p_invoice_id AND garage_id = v_garage_id;

  -- Revert linked job card status from delivered back to ready so it can be re-billed
  IF v_inv.job_card_id IS NOT NULL THEN
    UPDATE public.job_cards
    SET status = 'ready'
    WHERE id = v_inv.job_card_id
      AND garage_id = v_garage_id
      AND status = 'delivered';
  END IF;

  DELETE FROM public.invoices
  WHERE id = p_invoice_id AND garage_id = v_garage_id;

  INSERT INTO public.activity_logs (garage_id, staff_id, action, metadata)
  VALUES (
    v_garage_id,
    v_staff_id,
    'Deleted invoice ' || v_inv.invoice_number,
    jsonb_build_object('invoice_id', p_invoice_id, 'invoice_number', v_inv.invoice_number)
  );
END;
$$;

-- 3. Reinforce explicit grants and reload PostgREST schema cache
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated, service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_my_garage_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_garage_id() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_my_role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_role() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_my_staff_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_staff_id() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.delete_invoice_and_restore(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_invoice_and_restore(uuid) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
