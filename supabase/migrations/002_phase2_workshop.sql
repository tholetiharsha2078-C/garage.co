-- =============================================================================
-- Garage.co — Phase 2: Live Workshop Floor, Media Storage, Strict RLS & RPCs
-- =============================================================================
-- Idempotent migration: safe to run multiple times in Supabase SQL Editor.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. STAFF HELPER FUNCTION
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.get_my_staff_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id
  FROM public.staff_users
  WHERE auth_user_id = auth.uid()
    AND is_active = true
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.get_my_staff_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_staff_id() TO authenticated;

-- -----------------------------------------------------------------------------
-- 2. SUPABASE STORAGE BUCKET (job-media) & STORAGE RLS POLICIES
-- -----------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public)
VALUES ('job-media', 'job-media', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "job_media_select_public" ON storage.objects;
DROP POLICY IF EXISTS "job_media_insert_garage" ON storage.objects;
DROP POLICY IF EXISTS "job_media_update_garage" ON storage.objects;
DROP POLICY IF EXISTS "job_media_delete_garage" ON storage.objects;

CREATE POLICY "job_media_select_public"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'job-media');

CREATE POLICY "job_media_insert_garage"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'job-media'
    AND (storage.foldername(name))[1] = public.get_my_garage_id()::text
  );

CREATE POLICY "job_media_update_garage"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'job-media'
    AND (storage.foldername(name))[1] = public.get_my_garage_id()::text
  )
  WITH CHECK (
    bucket_id = 'job-media'
    AND (storage.foldername(name))[1] = public.get_my_garage_id()::text
  );

CREATE POLICY "job_media_delete_garage"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'job-media'
    AND (storage.foldername(name))[1] = public.get_my_garage_id()::text
  );

-- -----------------------------------------------------------------------------
-- 3. STRICT ROLE-BASED RLS UPDATES (Zero Price Leaks, Zero Unauthorized Edits)
-- -----------------------------------------------------------------------------

-- customers: owner & billing full CRUD; mechanic SELECT only within garage_id
DROP POLICY IF EXISTS "customers_select_office" ON public.customers;
DROP POLICY IF EXISTS "customers_insert_office" ON public.customers;
DROP POLICY IF EXISTS "customers_update_office" ON public.customers;
DROP POLICY IF EXISTS "customers_delete_owner" ON public.customers;
DROP POLICY IF EXISTS "customers_select_member" ON public.customers;
DROP POLICY IF EXISTS "customers_delete_office" ON public.customers;

CREATE POLICY "customers_select_member"
  ON public.customers FOR SELECT
  TO authenticated
  USING (garage_id = public.get_my_garage_id());

CREATE POLICY "customers_insert_office"
  ON public.customers FOR INSERT
  TO authenticated
  WITH CHECK (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  );

CREATE POLICY "customers_update_office"
  ON public.customers FOR UPDATE
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  )
  WITH CHECK (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  );

CREATE POLICY "customers_delete_office"
  ON public.customers FOR DELETE
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  );

-- vehicles: owner & billing full CRUD; mechanic SELECT only within garage_id
DROP POLICY IF EXISTS "vehicles_select_member" ON public.vehicles;
DROP POLICY IF EXISTS "vehicles_insert_office" ON public.vehicles;
DROP POLICY IF EXISTS "vehicles_update_office" ON public.vehicles;
DROP POLICY IF EXISTS "vehicles_delete_owner" ON public.vehicles;
DROP POLICY IF EXISTS "vehicles_delete_office" ON public.vehicles;

CREATE POLICY "vehicles_select_member"
  ON public.vehicles FOR SELECT
  TO authenticated
  USING (garage_id = public.get_my_garage_id());

CREATE POLICY "vehicles_insert_office"
  ON public.vehicles FOR INSERT
  TO authenticated
  WITH CHECK (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  );

CREATE POLICY "vehicles_update_office"
  ON public.vehicles FOR UPDATE
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  )
  WITH CHECK (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  );

CREATE POLICY "vehicles_delete_office"
  ON public.vehicles FOR DELETE
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  );

-- job_cards: owner & billing full CRUD; mechanic SELECT only on assigned cards (NO direct UPDATE)
DROP POLICY IF EXISTS "job_cards_select_member" ON public.job_cards;
DROP POLICY IF EXISTS "job_cards_insert_office" ON public.job_cards;
DROP POLICY IF EXISTS "job_cards_update_member" ON public.job_cards;
DROP POLICY IF EXISTS "job_cards_delete_owner" ON public.job_cards;
DROP POLICY IF EXISTS "job_cards_select_role" ON public.job_cards;
DROP POLICY IF EXISTS "job_cards_update_office" ON public.job_cards;
DROP POLICY IF EXISTS "job_cards_delete_office" ON public.job_cards;

CREATE POLICY "job_cards_select_role"
  ON public.job_cards FOR SELECT
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND (
      public.get_my_role() IN ('owner', 'billing')
      OR (
        public.get_my_role() = 'mechanic'
        AND assigned_mechanic_id = public.get_my_staff_id()
      )
    )
  );

CREATE POLICY "job_cards_insert_office"
  ON public.job_cards FOR INSERT
  TO authenticated
  WITH CHECK (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  );

CREATE POLICY "job_cards_update_office"
  ON public.job_cards FOR UPDATE
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  )
  WITH CHECK (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  );

CREATE POLICY "job_cards_delete_office"
  ON public.job_cards FOR DELETE
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  );

-- job_items: owner & billing full CRUD; mechanic SELECT only within garage_id (NO direct INSERT/UPDATE/DELETE)
DROP POLICY IF EXISTS "job_items_select_member" ON public.job_items;
DROP POLICY IF EXISTS "job_items_insert_member" ON public.job_items;
DROP POLICY IF EXISTS "job_items_update_member" ON public.job_items;
DROP POLICY IF EXISTS "job_items_delete_office" ON public.job_items;
DROP POLICY IF EXISTS "job_items_insert_office" ON public.job_items;
DROP POLICY IF EXISTS "job_items_update_office" ON public.job_items;

CREATE POLICY "job_items_select_member"
  ON public.job_items FOR SELECT
  TO authenticated
  USING (garage_id = public.get_my_garage_id());

CREATE POLICY "job_items_insert_office"
  ON public.job_items FOR INSERT
  TO authenticated
  WITH CHECK (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  );

CREATE POLICY "job_items_update_office"
  ON public.job_items FOR UPDATE
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  )
  WITH CHECK (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  );

CREATE POLICY "job_items_delete_office"
  ON public.job_items FOR DELETE
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  );

-- inventory_parts: SELECT & mutations restricted to owner & billing only (mechanics use mechanic_list_parts RPC)
DROP POLICY IF EXISTS "inventory_parts_select_member" ON public.inventory_parts;
DROP POLICY IF EXISTS "inventory_parts_select_office" ON public.inventory_parts;
DROP POLICY IF EXISTS "inventory_parts_insert_office" ON public.inventory_parts;
DROP POLICY IF EXISTS "inventory_parts_update_office" ON public.inventory_parts;
DROP POLICY IF EXISTS "inventory_parts_delete_owner" ON public.inventory_parts;

CREATE POLICY "inventory_parts_select_office"
  ON public.inventory_parts FOR SELECT
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  );

CREATE POLICY "inventory_parts_insert_office"
  ON public.inventory_parts FOR INSERT
  TO authenticated
  WITH CHECK (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  );

CREATE POLICY "inventory_parts_update_office"
  ON public.inventory_parts FOR UPDATE
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  )
  WITH CHECK (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  );

CREATE POLICY "inventory_parts_delete_owner"
  ON public.inventory_parts FOR DELETE
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() = 'owner'
  );

-- -----------------------------------------------------------------------------
-- 4. ATOMIC & SECURE RPC FUNCTIONS
-- -----------------------------------------------------------------------------

-- 4a. append_job_media
CREATE OR REPLACE FUNCTION public.append_job_media(
  p_job_card_id uuid,
  p_urls text[]
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_garage_id uuid := public.get_my_garage_id();
  v_role text := public.get_my_role();
  v_staff_id uuid := public.get_my_staff_id();
  v_card_garage_id uuid;
  v_assigned_mechanic_id uuid;
BEGIN
  IF v_garage_id IS NULL OR v_role IS NULL OR v_staff_id IS NULL THEN
    RAISE EXCEPTION 'Authentication and active garage membership required.';
  END IF;

  IF p_urls IS NULL OR coalesce(array_length(p_urls, 1), 0) = 0 THEN
    RETURN;
  END IF;

  SELECT garage_id, assigned_mechanic_id
  INTO v_card_garage_id, v_assigned_mechanic_id
  FROM public.job_cards
  WHERE id = p_job_card_id;

  IF NOT FOUND OR v_card_garage_id <> v_garage_id THEN
    RAISE EXCEPTION 'Job card not found in your garage.';
  END IF;

  IF v_role = 'mechanic' AND v_assigned_mechanic_id IS DISTINCT FROM v_staff_id THEN
    RAISE EXCEPTION 'Mechanics can only upload media to assigned job cards.';
  END IF;

  IF v_role NOT IN ('owner', 'billing', 'mechanic') THEN
    RAISE EXCEPTION 'Insufficient role permissions.';
  END IF;

  UPDATE public.job_cards
  SET intake_media_urls = array_cat(COALESCE(intake_media_urls, '{}'), p_urls)
  WHERE id = p_job_card_id;
END;
$$;

REVOKE ALL ON FUNCTION public.append_job_media(uuid, text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.append_job_media(uuid, text[]) TO authenticated;

-- 4b. mechanic_update_job_status
CREATE OR REPLACE FUNCTION public.mechanic_update_job_status(
  p_job_card_id uuid,
  p_status text,
  p_mechanic_notes text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_garage_id uuid := public.get_my_garage_id();
  v_role text := public.get_my_role();
  v_staff_id uuid := public.get_my_staff_id();
BEGIN
  IF v_role <> 'mechanic' OR v_garage_id IS NULL OR v_staff_id IS NULL THEN
    RAISE EXCEPTION 'Only assigned mechanics can call this action.';
  END IF;

  IF p_status IS NULL OR p_status NOT IN ('in_progress', 'ready') THEN
    RAISE EXCEPTION 'Invalid mechanic status "%". Allowed: in_progress, ready.', coalesce(p_status, '');
  END IF;

  UPDATE public.job_cards
  SET
    status = p_status,
    mechanic_notes = COALESCE(p_mechanic_notes, mechanic_notes),
    completed_at = CASE WHEN p_status = 'ready' THEN now() ELSE completed_at END
  WHERE id = p_job_card_id
    AND garage_id = v_garage_id
    AND assigned_mechanic_id = v_staff_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Job card not found or not assigned to you.';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.mechanic_update_job_status(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mechanic_update_job_status(uuid, text, text) TO authenticated;

-- 4c. mechanic_list_parts (returns NO selling_price or buying_price)
CREATE OR REPLACE FUNCTION public.mechanic_list_parts()
RETURNS TABLE (
  id uuid,
  part_name text,
  category text,
  stock_qty int
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_garage_id uuid := public.get_my_garage_id();
  v_role text := public.get_my_role();
BEGIN
  IF v_garage_id IS NULL OR v_role NOT IN ('mechanic', 'owner', 'billing') THEN
    RAISE EXCEPTION 'Authentication and active garage membership required.';
  END IF;

  RETURN QUERY
  SELECT ip.id, ip.part_name, ip.category, ip.stock_qty
  FROM public.inventory_parts ip
  WHERE ip.garage_id = v_garage_id
  ORDER BY ip.part_name ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.mechanic_list_parts() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mechanic_list_parts() TO authenticated;

-- 4d. mechanic_request_part (looks up selling_price server-side, sets pending_customer)
CREATE OR REPLACE FUNCTION public.mechanic_request_part(
  p_job_card_id uuid,
  p_part_id uuid,
  p_qty numeric
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_garage_id uuid := public.get_my_garage_id();
  v_role text := public.get_my_role();
  v_staff_id uuid := public.get_my_staff_id();
  v_part_name text;
  v_selling_price numeric;
  v_item_id uuid;
BEGIN
  IF v_role <> 'mechanic' OR v_garage_id IS NULL OR v_staff_id IS NULL THEN
    RAISE EXCEPTION 'Only assigned mechanics can request parts.';
  END IF;

  IF p_qty IS NULL OR p_qty <= 0 THEN
    RAISE EXCEPTION 'Quantity must be greater than 0.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.job_cards
    WHERE id = p_job_card_id
      AND garage_id = v_garage_id
      AND assigned_mechanic_id = v_staff_id
  ) THEN
    RAISE EXCEPTION 'Job card not found or not assigned to you.';
  END IF;

  SELECT part_name, selling_price
  INTO v_part_name, v_selling_price
  FROM public.inventory_parts
  WHERE id = p_part_id
    AND garage_id = v_garage_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Part not found in your garage warehouse.';
  END IF;

  INSERT INTO public.job_items (
    garage_id,
    job_card_id,
    item_type,
    part_id,
    description,
    qty,
    unit_price,
    is_customer_provided,
    approval_status
  )
  VALUES (
    v_garage_id,
    p_job_card_id,
    'part',
    p_part_id,
    v_part_name,
    p_qty,
    COALESCE(v_selling_price, 0),
    false,
    'pending_customer'
  )
  RETURNING id INTO v_item_id;

  RETURN v_item_id;
END;
$$;

REVOKE ALL ON FUNCTION public.mechanic_request_part(uuid, uuid, numeric) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mechanic_request_part(uuid, uuid, numeric) TO authenticated;

-- -----------------------------------------------------------------------------
-- 5. ENABLE SUPABASE REALTIME ON job_cards (Idempotent)
-- -----------------------------------------------------------------------------

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'job_cards'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.job_cards;
  END IF;
END $$;
