-- =============================================================================
-- Garage.co — Phase 1 Initial Schema, Bulletproof RLS & Onboarding RPC
-- =============================================================================
-- Run this entire file in the Supabase SQL Editor.
-- All 14 multi-tenant tables enforce strict garage_id + role-based isolation.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. TABLES (14 Core Tables)
-- -----------------------------------------------------------------------------

-- 1. garages
CREATE TABLE public.garages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  phone text NOT NULL,
  address text,
  gst_number text,
  upi_id text,
  plan_tier text NOT NULL DEFAULT 'basic' CHECK (plan_tier IN ('basic', 'pro')),
  enabled_modules jsonb NOT NULL DEFAULT '{"sublet": true, "petty_cash": true, "commission": true, "doc_reminders": true}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2. staff_users
CREATE TABLE public.staff_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  garage_id uuid NOT NULL REFERENCES public.garages(id) ON DELETE CASCADE,
  auth_user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  phone text NOT NULL,
  role text NOT NULL CHECK (role IN ('owner', 'billing', 'mechanic')),
  preferred_language text NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'hi', 'kn')),
  commission_rate numeric NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_staff_users_garage_id ON public.staff_users(garage_id);

-- 3. customers
CREATE TABLE public.customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  garage_id uuid NOT NULL REFERENCES public.garages(id) ON DELETE CASCADE,
  name text NOT NULL,
  phone text NOT NULL,
  pending_dues numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (garage_id, phone)
);

CREATE INDEX idx_customers_garage_id ON public.customers(garage_id);

-- 4. vehicles
CREATE TABLE public.vehicles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  garage_id uuid NOT NULL REFERENCES public.garages(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  reg_number text NOT NULL,
  type text NOT NULL CHECK (type IN ('2W', '4W')),
  brand_model text NOT NULL,
  preset_3d_model text NOT NULL DEFAULT 'hatchback',
  color_hex text NOT NULL DEFAULT '#e11d48',
  last_odometer int NOT NULL DEFAULT 0,
  insurance_expiry date,
  puc_expiry date,
  next_service_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (garage_id, reg_number)
);

CREATE INDEX idx_vehicles_garage_id ON public.vehicles(garage_id);

-- 5. vendors
CREATE TABLE public.vendors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  garage_id uuid NOT NULL REFERENCES public.garages(id) ON DELETE CASCADE,
  name text NOT NULL,
  phone text,
  type text NOT NULL CHECK (type IN ('parts_supplier', 'sublet_partner')),
  pending_payable numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_vendors_garage_id ON public.vendors(garage_id);

-- 6. inventory_parts
CREATE TABLE public.inventory_parts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  garage_id uuid NOT NULL REFERENCES public.garages(id) ON DELETE CASCADE,
  part_name text NOT NULL,
  category text NOT NULL CHECK (category IN ('2W', '4W', 'both')),
  selling_price numeric NOT NULL DEFAULT 0,
  stock_qty int NOT NULL DEFAULT 0,
  low_stock_threshold int NOT NULL DEFAULT 5,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_inventory_parts_garage_id ON public.inventory_parts(garage_id);

-- 7. inventory_part_costs (Owner-Only Table to prevent column leaks)
CREATE TABLE public.inventory_part_costs (
  part_id uuid PRIMARY KEY REFERENCES public.inventory_parts(id) ON DELETE CASCADE,
  garage_id uuid NOT NULL REFERENCES public.garages(id) ON DELETE CASCADE,
  buying_price numeric NOT NULL DEFAULT 0,
  vendor_id uuid REFERENCES public.vendors(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_inventory_part_costs_garage_id ON public.inventory_part_costs(garage_id);

-- 8. job_cards
CREATE TABLE public.job_cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  garage_id uuid NOT NULL REFERENCES public.garages(id) ON DELETE CASCADE,
  vehicle_id uuid NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
  assigned_mechanic_id uuid REFERENCES public.staff_users(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'checked_in' CHECK (
    status IN ('checked_in', 'estimate_sent', 'approved', 'in_progress', 'quality_check', 'ready', 'delivered')
  ),
  odometer_reading int,
  customer_complaints text,
  intake_media_urls text[] NOT NULL DEFAULT '{}',
  mechanic_notes text,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_job_cards_garage_id ON public.job_cards(garage_id);

-- 9. job_items
CREATE TABLE public.job_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  garage_id uuid NOT NULL REFERENCES public.garages(id) ON DELETE CASCADE,
  job_card_id uuid NOT NULL REFERENCES public.job_cards(id) ON DELETE CASCADE,
  item_type text NOT NULL CHECK (item_type IN ('part', 'labor', 'sublet')),
  part_id uuid REFERENCES public.inventory_parts(id) ON DELETE SET NULL,
  description text NOT NULL,
  qty numeric NOT NULL DEFAULT 1,
  unit_price numeric NOT NULL DEFAULT 0,
  is_customer_provided boolean NOT NULL DEFAULT false,
  approval_status text NOT NULL DEFAULT 'approved' CHECK (approval_status IN ('approved', 'pending_customer')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_job_items_garage_id ON public.job_items(garage_id);

-- 10. invoices
CREATE TABLE public.invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  garage_id uuid NOT NULL REFERENCES public.garages(id) ON DELETE CASCADE,
  job_card_id uuid REFERENCES public.job_cards(id) ON DELETE SET NULL,
  customer_id uuid REFERENCES public.customers(id) ON DELETE SET NULL,
  vehicle_id uuid REFERENCES public.vehicles(id) ON DELETE SET NULL,
  invoice_number text NOT NULL,
  is_gst_bill boolean NOT NULL DEFAULT false,
  parts_total numeric NOT NULL DEFAULT 0,
  labor_total numeric NOT NULL DEFAULT 0,
  tax_amount numeric NOT NULL DEFAULT 0,
  discount_amount numeric NOT NULL DEFAULT 0,
  grand_total numeric NOT NULL DEFAULT 0,
  paid_amount numeric NOT NULL DEFAULT 0,
  payment_mode text NOT NULL CHECK (payment_mode IN ('cash', 'upi', 'card', 'khata')),
  pdf_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (garage_id, invoice_number)
);

CREATE INDEX idx_invoices_garage_id ON public.invoices(garage_id);

-- 11. warranties
CREATE TABLE public.warranties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  garage_id uuid NOT NULL REFERENCES public.garages(id) ON DELETE CASCADE,
  vehicle_id uuid NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
  invoice_id uuid REFERENCES public.invoices(id) ON DELETE SET NULL,
  part_name text NOT NULL,
  serial_number text,
  warranty_card_photo_url text,
  start_date date,
  expiry_date date,
  vendor_name text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_warranties_garage_id ON public.warranties(garage_id);

-- 12. appointments
CREATE TABLE public.appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  garage_id uuid NOT NULL REFERENCES public.garages(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  vehicle_id uuid NOT NULL REFERENCES public.vehicles(id) ON DELETE CASCADE,
  requested_date date NOT NULL,
  time_slot text NOT NULL CHECK (time_slot IN ('morning', 'afternoon')),
  service_type text,
  status text NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'confirmed', 'converted_to_job', 'cancelled')
  ),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_appointments_garage_id ON public.appointments(garage_id);

-- 13. petty_expenses
CREATE TABLE public.petty_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  garage_id uuid NOT NULL REFERENCES public.garages(id) ON DELETE CASCADE,
  title text NOT NULL,
  amount numeric NOT NULL,
  logged_by uuid NOT NULL REFERENCES public.staff_users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_petty_expenses_garage_id ON public.petty_expenses(garage_id);

-- 14. activity_logs
CREATE TABLE public.activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  garage_id uuid NOT NULL REFERENCES public.garages(id) ON DELETE CASCADE,
  staff_id uuid NOT NULL REFERENCES public.staff_users(id) ON DELETE CASCADE,
  action text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_activity_logs_garage_id ON public.activity_logs(garage_id);

-- -----------------------------------------------------------------------------
-- 2. SECURITY DEFINER HELPER FUNCTIONS (Prevent 42P17 Infinite Recursion)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.get_my_garage_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT garage_id
  FROM public.staff_users
  WHERE auth_user_id = auth.uid()
    AND is_active = true
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role
  FROM public.staff_users
  WHERE auth_user_id = auth.uid()
    AND is_active = true
  LIMIT 1;
$$;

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

REVOKE ALL ON FUNCTION public.get_my_garage_id() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_my_role() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_my_staff_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_garage_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_staff_id() TO authenticated;

-- -----------------------------------------------------------------------------
-- 3. ENABLE ROW LEVEL SECURITY ON ALL 14 TABLES
-- -----------------------------------------------------------------------------

ALTER TABLE public.garages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_parts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_part_costs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.warranties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.petty_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- 4. STRICT RLS POLICIES
-- -----------------------------------------------------------------------------

-- garages: SELECT for garage members; UPDATE strictly for owner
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

CREATE POLICY "garages_update_owner"
  ON public.garages FOR UPDATE
  TO authenticated
  USING (id = public.get_my_garage_id() AND public.get_my_role() = 'owner')
  WITH CHECK (id = public.get_my_garage_id() AND public.get_my_role() = 'owner');

-- staff_users: SELECT own row or garage members; INSERT/UPDATE/DELETE strictly for owner
CREATE POLICY "staff_users_select_member"
  ON public.staff_users FOR SELECT
  TO authenticated
  USING (
    auth_user_id = auth.uid()
    OR garage_id = public.get_my_garage_id()
  );

CREATE POLICY "staff_users_insert_owner"
  ON public.staff_users FOR INSERT
  TO authenticated
  WITH CHECK (garage_id = public.get_my_garage_id() AND public.get_my_role() = 'owner');

CREATE POLICY "staff_users_update_owner"
  ON public.staff_users FOR UPDATE
  TO authenticated
  USING (garage_id = public.get_my_garage_id() AND public.get_my_role() = 'owner')
  WITH CHECK (garage_id = public.get_my_garage_id() AND public.get_my_role() = 'owner');

CREATE POLICY "staff_users_delete_owner"
  ON public.staff_users FOR DELETE
  TO authenticated
  USING (garage_id = public.get_my_garage_id() AND public.get_my_role() = 'owner');

-- customers: owner & billing manage; mechanics have no financial/customer dues access
CREATE POLICY "customers_select_office"
  ON public.customers FOR SELECT
  TO authenticated
  USING (garage_id = public.get_my_garage_id() AND public.get_my_role() IN ('owner', 'billing'));

CREATE POLICY "customers_insert_office"
  ON public.customers FOR INSERT
  TO authenticated
  WITH CHECK (garage_id = public.get_my_garage_id() AND public.get_my_role() IN ('owner', 'billing'));

CREATE POLICY "customers_update_office"
  ON public.customers FOR UPDATE
  TO authenticated
  USING (garage_id = public.get_my_garage_id() AND public.get_my_role() IN ('owner', 'billing'))
  WITH CHECK (garage_id = public.get_my_garage_id() AND public.get_my_role() IN ('owner', 'billing'));

CREATE POLICY "customers_delete_owner"
  ON public.customers FOR DELETE
  TO authenticated
  USING (garage_id = public.get_my_garage_id() AND public.get_my_role() = 'owner');

-- vehicles: SELECT for garage staff; INSERT/UPDATE for owner & billing; DELETE for owner
CREATE POLICY "vehicles_select_member"
  ON public.vehicles FOR SELECT
  TO authenticated
  USING (garage_id = public.get_my_garage_id());

CREATE POLICY "vehicles_insert_office"
  ON public.vehicles FOR INSERT
  TO authenticated
  WITH CHECK (garage_id = public.get_my_garage_id() AND public.get_my_role() IN ('owner', 'billing'));

CREATE POLICY "vehicles_update_office"
  ON public.vehicles FOR UPDATE
  TO authenticated
  USING (garage_id = public.get_my_garage_id() AND public.get_my_role() IN ('owner', 'billing'))
  WITH CHECK (garage_id = public.get_my_garage_id() AND public.get_my_role() IN ('owner', 'billing'));

CREATE POLICY "vehicles_delete_owner"
  ON public.vehicles FOR DELETE
  TO authenticated
  USING (garage_id = public.get_my_garage_id() AND public.get_my_role() = 'owner');

-- vendors: ALL operations strictly restricted to owner
CREATE POLICY "vendors_owner_all"
  ON public.vendors FOR ALL
  TO authenticated
  USING (garage_id = public.get_my_garage_id() AND public.get_my_role() = 'owner')
  WITH CHECK (garage_id = public.get_my_garage_id() AND public.get_my_role() = 'owner');

-- inventory_parts: SELECT for garage staff; INSERT/UPDATE for owner & billing; DELETE for owner
CREATE POLICY "inventory_parts_select_member"
  ON public.inventory_parts FOR SELECT
  TO authenticated
  USING (garage_id = public.get_my_garage_id());

CREATE POLICY "inventory_parts_insert_office"
  ON public.inventory_parts FOR INSERT
  TO authenticated
  WITH CHECK (garage_id = public.get_my_garage_id() AND public.get_my_role() IN ('owner', 'billing'));

CREATE POLICY "inventory_parts_update_office"
  ON public.inventory_parts FOR UPDATE
  TO authenticated
  USING (garage_id = public.get_my_garage_id() AND public.get_my_role() IN ('owner', 'billing'))
  WITH CHECK (garage_id = public.get_my_garage_id() AND public.get_my_role() IN ('owner', 'billing'));

CREATE POLICY "inventory_parts_delete_owner"
  ON public.inventory_parts FOR DELETE
  TO authenticated
  USING (garage_id = public.get_my_garage_id() AND public.get_my_role() = 'owner');

-- inventory_part_costs: ALL operations strictly restricted to owner
CREATE POLICY "inventory_part_costs_owner_all"
  ON public.inventory_part_costs FOR ALL
  TO authenticated
  USING (garage_id = public.get_my_garage_id() AND public.get_my_role() = 'owner')
  WITH CHECK (garage_id = public.get_my_garage_id() AND public.get_my_role() = 'owner');

-- job_cards: SELECT/UPDATE for garage staff; INSERT for owner & billing; DELETE for owner
CREATE POLICY "job_cards_select_member"
  ON public.job_cards FOR SELECT
  TO authenticated
  USING (garage_id = public.get_my_garage_id());

CREATE POLICY "job_cards_insert_office"
  ON public.job_cards FOR INSERT
  TO authenticated
  WITH CHECK (garage_id = public.get_my_garage_id() AND public.get_my_role() IN ('owner', 'billing'));

CREATE POLICY "job_cards_update_member"
  ON public.job_cards FOR UPDATE
  TO authenticated
  USING (garage_id = public.get_my_garage_id())
  WITH CHECK (garage_id = public.get_my_garage_id());

CREATE POLICY "job_cards_delete_owner"
  ON public.job_cards FOR DELETE
  TO authenticated
  USING (garage_id = public.get_my_garage_id() AND public.get_my_role() = 'owner');

-- job_items: SELECT/INSERT/UPDATE for garage staff; DELETE for owner & billing
CREATE POLICY "job_items_select_member"
  ON public.job_items FOR SELECT
  TO authenticated
  USING (garage_id = public.get_my_garage_id());

CREATE POLICY "job_items_insert_member"
  ON public.job_items FOR INSERT
  TO authenticated
  WITH CHECK (garage_id = public.get_my_garage_id());

CREATE POLICY "job_items_update_member"
  ON public.job_items FOR UPDATE
  TO authenticated
  USING (garage_id = public.get_my_garage_id())
  WITH CHECK (garage_id = public.get_my_garage_id());

CREATE POLICY "job_items_delete_office"
  ON public.job_items FOR DELETE
  TO authenticated
  USING (garage_id = public.get_my_garage_id() AND public.get_my_role() IN ('owner', 'billing'));

-- invoices: SELECT/INSERT/UPDATE for owner & billing; DELETE strictly owner; ZERO access for mechanic
CREATE POLICY "invoices_select_office"
  ON public.invoices FOR SELECT
  TO authenticated
  USING (garage_id = public.get_my_garage_id() AND public.get_my_role() IN ('owner', 'billing'));

CREATE POLICY "invoices_insert_office"
  ON public.invoices FOR INSERT
  TO authenticated
  WITH CHECK (garage_id = public.get_my_garage_id() AND public.get_my_role() IN ('owner', 'billing'));

CREATE POLICY "invoices_update_office"
  ON public.invoices FOR UPDATE
  TO authenticated
  USING (garage_id = public.get_my_garage_id() AND public.get_my_role() IN ('owner', 'billing'))
  WITH CHECK (garage_id = public.get_my_garage_id() AND public.get_my_role() IN ('owner', 'billing'));

CREATE POLICY "invoices_delete_owner"
  ON public.invoices FOR DELETE
  TO authenticated
  USING (garage_id = public.get_my_garage_id() AND public.get_my_role() = 'owner');

-- warranties: SELECT/INSERT/UPDATE for owner & billing; DELETE for owner
CREATE POLICY "warranties_select_office"
  ON public.warranties FOR SELECT
  TO authenticated
  USING (garage_id = public.get_my_garage_id() AND public.get_my_role() IN ('owner', 'billing'));

CREATE POLICY "warranties_insert_office"
  ON public.warranties FOR INSERT
  TO authenticated
  WITH CHECK (garage_id = public.get_my_garage_id() AND public.get_my_role() IN ('owner', 'billing'));

CREATE POLICY "warranties_update_office"
  ON public.warranties FOR UPDATE
  TO authenticated
  USING (garage_id = public.get_my_garage_id() AND public.get_my_role() IN ('owner', 'billing'))
  WITH CHECK (garage_id = public.get_my_garage_id() AND public.get_my_role() IN ('owner', 'billing'));

CREATE POLICY "warranties_delete_owner"
  ON public.warranties FOR DELETE
  TO authenticated
  USING (garage_id = public.get_my_garage_id() AND public.get_my_role() = 'owner');

-- appointments: SELECT/INSERT/UPDATE for owner & billing; DELETE for owner
CREATE POLICY "appointments_select_office"
  ON public.appointments FOR SELECT
  TO authenticated
  USING (garage_id = public.get_my_garage_id() AND public.get_my_role() IN ('owner', 'billing'));

CREATE POLICY "appointments_insert_office"
  ON public.appointments FOR INSERT
  TO authenticated
  WITH CHECK (garage_id = public.get_my_garage_id() AND public.get_my_role() IN ('owner', 'billing'));

CREATE POLICY "appointments_update_office"
  ON public.appointments FOR UPDATE
  TO authenticated
  USING (garage_id = public.get_my_garage_id() AND public.get_my_role() IN ('owner', 'billing'))
  WITH CHECK (garage_id = public.get_my_garage_id() AND public.get_my_role() IN ('owner', 'billing'));

CREATE POLICY "appointments_delete_owner"
  ON public.appointments FOR DELETE
  TO authenticated
  USING (garage_id = public.get_my_garage_id() AND public.get_my_role() = 'owner');

-- petty_expenses: owner has full garage access; billing can insert & read/edit/delete own rows; mechanics ZERO access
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
    AND public.get_my_role() IN ('owner', 'billing')
    AND (public.get_my_role() = 'owner' OR logged_by = public.get_my_staff_id())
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

-- activity_logs: INSERT allowed for all garage staff; SELECT strictly restricted to owner
CREATE POLICY "activity_logs_insert_member"
  ON public.activity_logs FOR INSERT
  TO authenticated
  WITH CHECK (
    garage_id = public.get_my_garage_id()
    AND staff_id = public.get_my_staff_id()
  );

CREATE POLICY "activity_logs_select_owner"
  ON public.activity_logs FOR SELECT
  TO authenticated
  USING (garage_id = public.get_my_garage_id() AND public.get_my_role() = 'owner');

-- -----------------------------------------------------------------------------
-- 5. PRIVILEGE-SAFE LANGUAGE UPDATE RPC
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.update_my_language(p_lang text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  IF p_lang IS NULL OR p_lang NOT IN ('en', 'hi', 'kn') THEN
    RAISE EXCEPTION 'Unsupported language "%". Allowed: en, hi, kn.', coalesce(p_lang, '');
  END IF;

  UPDATE public.staff_users
  SET preferred_language = p_lang
  WHERE auth_user_id = v_uid
    AND is_active = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Active staff profile not found.';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.update_my_language(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_my_language(text) TO authenticated;

-- -----------------------------------------------------------------------------
-- 6. ATOMIC ONBOARDING RPC (Creates Garage, Owner & 25 Starter Indian Parts)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.create_garage_and_owner(
  p_garage_name text,
  p_garage_slug text,
  p_owner_name text,
  p_phone text,
  p_upi_id text DEFAULT NULL,
  p_gst_number text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_garage_id uuid;
  v_staff_id uuid;
  v_clean_name text := trim(coalesce(p_garage_name, ''));
  v_clean_owner text := trim(coalesce(p_owner_name, ''));
  v_clean_phone text := trim(coalesce(p_phone, ''));
  v_clean_slug text;
  v_clean_upi text := nullif(trim(coalesce(p_upi_id, '')), '');
  v_clean_gst text := nullif(upper(trim(coalesce(p_gst_number, ''))), '');
BEGIN
  -- 1. Verify authentication & ensure user does not already belong to a garage
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'You must be signed in to create a garage.';
  END IF;

  IF EXISTS (SELECT 1 FROM public.staff_users WHERE auth_user_id = v_uid) THEN
    RAISE EXCEPTION 'Your account is already linked to a garage.';
  END IF;

  IF length(v_clean_name) < 2 THEN
    RAISE EXCEPTION 'Garage name must be at least 2 characters.';
  END IF;

  IF length(v_clean_owner) < 2 THEN
    RAISE EXCEPTION 'Owner name must be at least 2 characters.';
  END IF;

  IF length(v_clean_phone) < 8 THEN
    RAISE EXCEPTION 'Please provide a valid phone number.';
  END IF;

  -- 2. Normalize slug and verify uniqueness
  v_clean_slug := regexp_replace(lower(trim(coalesce(p_garage_slug, ''))), '[^a-z0-9-]+', '-', 'g');
  v_clean_slug := regexp_replace(v_clean_slug, '-{2,}', '-', 'g');
  v_clean_slug := trim(both '-' from v_clean_slug);

  IF length(v_clean_slug) < 2 OR v_clean_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' THEN
    RAISE EXCEPTION 'Invalid garage slug. Use lowercase letters, numbers, and hyphens only.';
  END IF;

  IF EXISTS (SELECT 1 FROM public.garages WHERE slug = v_clean_slug) THEN
    RAISE EXCEPTION 'Slug "%" is already taken. Please choose a different URL slug.', v_clean_slug;
  END IF;

  -- 3. Insert garage and owner staff record
  INSERT INTO public.garages (name, slug, phone, upi_id, gst_number)
  VALUES (v_clean_name, v_clean_slug, v_clean_phone, v_clean_upi, v_clean_gst)
  RETURNING id INTO v_garage_id;

  INSERT INTO public.staff_users (garage_id, auth_user_id, name, phone, role, preferred_language, is_active)
  VALUES (v_garage_id, v_uid, v_clean_owner, v_clean_phone, 'owner', 'en', true)
  RETURNING id INTO v_staff_id;

  -- 4. Seed 25 common Indian 2W & 4W starter spare parts + owner-only buying prices
  WITH starter_parts (part_name, category, selling_price, buying_price, stock_qty, low_stock_threshold) AS (
    VALUES
      ('Castrol Activ 4T 20W-40 (1L)', '2W', 430::numeric, 345::numeric, 18, 5),
      ('Motul 5100 10W-40 Semi-Synthetic (1L)', '2W', 680::numeric, 540::numeric, 12, 4),
      ('Servo 4T Zoom 10W-30 Scooter Oil (800ml)', '2W', 340::numeric, 265::numeric, 15, 5),
      ('Shell Helix HX5 15W-40 Engine Oil (3.5L)', '4W', 1650::numeric, 1320::numeric, 8, 3),
      ('Castrol Magnatec 5W-30 Full Synthetic (3.5L)', '4W', 2450::numeric, 1980::numeric, 6, 3),
      ('Bosch 2W Spark Plug (UR5DC)', '2W', 135::numeric, 90::numeric, 25, 8),
      ('NGK 4W Spark Plug Set (4 pcs)', '4W', 760::numeric, 560::numeric, 8, 3),
      ('Activa / Jupiter Air Filter Element', '2W', 195::numeric, 130::numeric, 16, 5),
      ('Pulsar / Apache Air Filter Foam', '2W', 240::numeric, 165::numeric, 12, 4),
      ('Maruti Swift / Baleno Air Filter', '4W', 420::numeric, 290::numeric, 10, 4),
      ('Hyundai i20 / Creta Cabin AC Filter', '4W', 490::numeric, 330::numeric, 9, 3),
      ('Bosch 4W Spin-On Oil Filter', '4W', 280::numeric, 185::numeric, 14, 5),
      ('ASK 2W Front Disc Brake Pad Set', '2W', 290::numeric, 190::numeric, 15, 5),
      ('ASK 2W Rear Drum Brake Shoe', '2W', 220::numeric, 145::numeric, 16, 5),
      ('Bosch 4W Front Brake Pad Set', '4W', 1480::numeric, 1050::numeric, 7, 3),
      ('2W Clutch Cable Universal (Hero/Honda)', '2W', 160::numeric, 95::numeric, 18, 5),
      ('Rolon 2W Chain Sprocket Kit (150cc)', '2W', 1150::numeric, 860::numeric, 6, 2),
      ('2W Scooter Drive V-Belt (Bando/Gates)', '2W', 620::numeric, 440::numeric, 8, 3),
      ('Amaron Pro Rider 4Ah 2W Battery (BTZ4L)', '2W', 1250::numeric, 980::numeric, 5, 2),
      ('Amaron Flo 35Ah 4W Battery (DIN35)', '4W', 4650::numeric, 3850::numeric, 3, 2),
      ('Wurth Engine Coolant Concentrate (1L)', '4W', 360::numeric, 245::numeric, 12, 4),
      ('TVS Girling Brake Fluid DOT 4 (500ml)', 'both', 240::numeric, 165::numeric, 14, 4),
      ('Bosch Eco Wiper Blade Pair (21"/16")', '4W', 580::numeric, 390::numeric, 10, 4),
      ('Philips H4 12V 60/55W Headlight Bulb', 'both', 260::numeric, 175::numeric, 16, 5),
      ('3M Chain Lube & Cleaner Spray Combo', '2W', 450::numeric, 320::numeric, 12, 4)
  ),
  inserted_parts AS (
    INSERT INTO public.inventory_parts (garage_id, part_name, category, selling_price, stock_qty, low_stock_threshold)
    SELECT v_garage_id, part_name, category, selling_price, stock_qty, low_stock_threshold
    FROM starter_parts
    RETURNING id, part_name
  )
  INSERT INTO public.inventory_part_costs (part_id, garage_id, buying_price, vendor_id)
  SELECT ip.id, v_garage_id, sp.buying_price, NULL
  FROM inserted_parts ip
  JOIN starter_parts sp ON sp.part_name = ip.part_name;

  -- 5. Log onboarding event
  INSERT INTO public.activity_logs (garage_id, staff_id, action, metadata)
  VALUES (
    v_garage_id,
    v_staff_id,
    'garage_onboarded',
    jsonb_build_object('slug', v_clean_slug, 'seeded_parts', 25)
  );

  RETURN v_garage_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_garage_and_owner(text, text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_garage_and_owner(text, text, text, text, text, text) TO authenticated;
