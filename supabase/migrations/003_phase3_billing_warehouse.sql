-- =============================================================================
-- Garage.co — Phase 3: Mini-Warehouse, Vendor Khata, Smart Billing & Warranties
-- =============================================================================
-- Idempotent migration: safe to run multiple times in Supabase SQL Editor.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. SCHEMA ENHANCEMENTS
-- -----------------------------------------------------------------------------

ALTER TABLE public.garages
  ADD COLUMN IF NOT EXISTS invoice_counter int NOT NULL DEFAULT 0;

ALTER TABLE public.warranties
  ALTER COLUMN vehicle_id DROP NOT NULL;

ALTER TABLE public.warranties
  ADD COLUMN IF NOT EXISTS customer_id uuid REFERENCES public.customers(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_warranties_customer_id
  ON public.warranties(customer_id);

CREATE UNIQUE INDEX IF NOT EXISTS invoices_job_card_id_unique
  ON public.invoices(job_card_id)
  WHERE job_card_id IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 2. NEW PHASE 3 TABLES
-- -----------------------------------------------------------------------------

-- 2a. invoice_items
CREATE TABLE IF NOT EXISTS public.invoice_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  garage_id uuid NOT NULL REFERENCES public.garages(id) ON DELETE CASCADE,
  invoice_id uuid NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  item_type text NOT NULL CHECK (item_type IN ('part', 'labor', 'sublet')),
  part_id uuid REFERENCES public.inventory_parts(id) ON DELETE SET NULL,
  description text NOT NULL,
  qty numeric NOT NULL CHECK (qty > 0),
  unit_price numeric NOT NULL CHECK (unit_price >= 0),
  is_customer_provided boolean NOT NULL DEFAULT false,
  gst_rate numeric NOT NULL DEFAULT 0 CHECK (gst_rate >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_invoice_items_garage_id
  ON public.invoice_items(garage_id);
CREATE INDEX IF NOT EXISTS idx_invoice_items_invoice_id
  ON public.invoice_items(invoice_id);

-- 2b. invoice_item_costs (STRICTLY OWNER-ONLY TABLE)
CREATE TABLE IF NOT EXISTS public.invoice_item_costs (
  invoice_item_id uuid PRIMARY KEY REFERENCES public.invoice_items(id) ON DELETE CASCADE,
  garage_id uuid NOT NULL REFERENCES public.garages(id) ON DELETE CASCADE,
  buying_price_snapshot numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_invoice_item_costs_garage_id
  ON public.invoice_item_costs(garage_id);

-- 2c. khata_payments
CREATE TABLE IF NOT EXISTS public.khata_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  garage_id uuid NOT NULL REFERENCES public.garages(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  amount numeric NOT NULL CHECK (amount > 0),
  payment_mode text NOT NULL CHECK (payment_mode IN ('cash', 'upi', 'card')),
  notes text,
  recorded_by uuid REFERENCES public.staff_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_khata_payments_garage_id
  ON public.khata_payments(garage_id);
CREATE INDEX IF NOT EXISTS idx_khata_payments_customer_id
  ON public.khata_payments(customer_id);

-- -----------------------------------------------------------------------------
-- 3. SUPABASE STORAGE BUCKET (warranty-cards) & STORAGE RLS POLICIES
-- -----------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public)
VALUES ('warranty-cards', 'warranty-cards', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "warranty_cards_select_public" ON storage.objects;
DROP POLICY IF EXISTS "warranty_cards_insert_office" ON storage.objects;
DROP POLICY IF EXISTS "warranty_cards_update_office" ON storage.objects;
DROP POLICY IF EXISTS "warranty_cards_delete_office" ON storage.objects;

CREATE POLICY "warranty_cards_select_public"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'warranty-cards');

CREATE POLICY "warranty_cards_insert_office"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'warranty-cards'
    AND public.get_my_role() IN ('owner', 'billing')
    AND (storage.foldername(name))[1] = public.get_my_garage_id()::text
  );

CREATE POLICY "warranty_cards_update_office"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'warranty-cards'
    AND public.get_my_role() IN ('owner', 'billing')
    AND (storage.foldername(name))[1] = public.get_my_garage_id()::text
  )
  WITH CHECK (
    bucket_id = 'warranty-cards'
    AND public.get_my_role() IN ('owner', 'billing')
    AND (storage.foldername(name))[1] = public.get_my_garage_id()::text
  );

CREATE POLICY "warranty_cards_delete_office"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'warranty-cards'
    AND public.get_my_role() IN ('owner', 'billing')
    AND (storage.foldername(name))[1] = public.get_my_garage_id()::text
  );

-- -----------------------------------------------------------------------------
-- 4. STRICT RLS POLICIES ON PHASE 3 TABLES
-- -----------------------------------------------------------------------------

ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_item_costs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.khata_payments ENABLE ROW LEVEL SECURITY;

-- invoice_items: owner & billing SELECT/INSERT/UPDATE; owner only DELETE; mechanics ZERO access
DROP POLICY IF EXISTS "invoice_items_select_office" ON public.invoice_items;
DROP POLICY IF EXISTS "invoice_items_insert_office" ON public.invoice_items;
DROP POLICY IF EXISTS "invoice_items_update_office" ON public.invoice_items;
DROP POLICY IF EXISTS "invoice_items_delete_owner" ON public.invoice_items;

CREATE POLICY "invoice_items_select_office"
  ON public.invoice_items FOR SELECT
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  );

CREATE POLICY "invoice_items_insert_office"
  ON public.invoice_items FOR INSERT
  TO authenticated
  WITH CHECK (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  );

CREATE POLICY "invoice_items_update_office"
  ON public.invoice_items FOR UPDATE
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  )
  WITH CHECK (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  );

CREATE POLICY "invoice_items_delete_owner"
  ON public.invoice_items FOR DELETE
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() = 'owner'
  );

-- invoice_item_costs: STRICTLY OWNER ONLY
DROP POLICY IF EXISTS "invoice_item_costs_owner_all" ON public.invoice_item_costs;

CREATE POLICY "invoice_item_costs_owner_all"
  ON public.invoice_item_costs FOR ALL
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() = 'owner'
  )
  WITH CHECK (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() = 'owner'
  );

-- warranties: owner & billing SELECT/INSERT/UPDATE; owner only DELETE
DROP POLICY IF EXISTS "warranties_select_office" ON public.warranties;
DROP POLICY IF EXISTS "warranties_insert_office" ON public.warranties;
DROP POLICY IF EXISTS "warranties_update_office" ON public.warranties;
DROP POLICY IF EXISTS "warranties_delete_owner" ON public.warranties;

CREATE POLICY "warranties_select_office"
  ON public.warranties FOR SELECT
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  );

CREATE POLICY "warranties_insert_office"
  ON public.warranties FOR INSERT
  TO authenticated
  WITH CHECK (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  );

CREATE POLICY "warranties_update_office"
  ON public.warranties FOR UPDATE
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  )
  WITH CHECK (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  );

CREATE POLICY "warranties_delete_owner"
  ON public.warranties FOR DELETE
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() = 'owner'
  );

-- khata_payments: owner & billing SELECT/INSERT/UPDATE; owner only DELETE
DROP POLICY IF EXISTS "khata_payments_select_office" ON public.khata_payments;
DROP POLICY IF EXISTS "khata_payments_insert_office" ON public.khata_payments;
DROP POLICY IF EXISTS "khata_payments_update_office" ON public.khata_payments;
DROP POLICY IF EXISTS "khata_payments_delete_owner" ON public.khata_payments;

CREATE POLICY "khata_payments_select_office"
  ON public.khata_payments FOR SELECT
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  );

CREATE POLICY "khata_payments_insert_office"
  ON public.khata_payments FOR INSERT
  TO authenticated
  WITH CHECK (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  );

CREATE POLICY "khata_payments_update_office"
  ON public.khata_payments FOR UPDATE
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  )
  WITH CHECK (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  );

CREATE POLICY "khata_payments_delete_owner"
  ON public.khata_payments FOR DELETE
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() = 'owner'
  );

-- inventory_part_costs & vendors: ensure strictly owner only
DROP POLICY IF EXISTS "inventory_part_costs_owner_all" ON public.inventory_part_costs;
CREATE POLICY "inventory_part_costs_owner_all"
  ON public.inventory_part_costs FOR ALL
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() = 'owner'
  )
  WITH CHECK (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() = 'owner'
  );

DROP POLICY IF EXISTS "vendors_owner_all" ON public.vendors;
CREATE POLICY "vendors_owner_all"
  ON public.vendors FOR ALL
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() = 'owner'
  )
  WITH CHECK (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() = 'owner'
  );

-- inventory_parts: SELECT/INSERT/UPDATE for owner & billing; DELETE for owner only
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
-- 5. ATOMIC POSTGRESQL RPC FUNCTIONS
-- -----------------------------------------------------------------------------

-- 5a. add_part_on_the_fly
CREATE OR REPLACE FUNCTION public.add_part_on_the_fly(
  p_part_name text,
  p_category text,
  p_selling_price numeric,
  p_stock_qty int DEFAULT 1,
  p_low_stock_threshold int DEFAULT 5,
  p_buying_price numeric DEFAULT NULL,
  p_vendor_id uuid DEFAULT NULL
)
RETURNS public.inventory_parts
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_garage_id uuid := public.get_my_garage_id();
  v_role text := public.get_my_role();
  v_staff_id uuid := public.get_my_staff_id();
  v_clean_name text := trim(coalesce(p_part_name, ''));
  v_part public.inventory_parts;
BEGIN
  IF v_garage_id IS NULL OR v_staff_id IS NULL OR v_role NOT IN ('owner', 'billing') THEN
    RAISE EXCEPTION 'Only active owner or billing staff can add spare parts.';
  END IF;

  IF length(v_clean_name) < 2 THEN
    RAISE EXCEPTION 'Part name must be at least 2 characters.';
  END IF;

  IF p_category IS NULL OR p_category NOT IN ('2W', '4W', 'both') THEN
    RAISE EXCEPTION 'Invalid category. Allowed: 2W, 4W, both.';
  END IF;

  IF p_selling_price IS NULL OR p_selling_price < 0 THEN
    RAISE EXCEPTION 'Selling price must be 0 or greater.';
  END IF;

  IF p_stock_qty IS NULL OR p_stock_qty < 0 THEN
    RAISE EXCEPTION 'Stock quantity must be 0 or greater.';
  END IF;

  IF p_low_stock_threshold IS NULL OR p_low_stock_threshold < 0 THEN
    RAISE EXCEPTION 'Low stock threshold must be 0 or greater.';
  END IF;

  IF p_vendor_id IS NOT NULL AND v_role = 'owner' THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.vendors WHERE id = p_vendor_id AND garage_id = v_garage_id
    ) THEN
      RAISE EXCEPTION 'Vendor not found in your garage.';
    END IF;
  END IF;

  INSERT INTO public.inventory_parts (
    garage_id, part_name, category, selling_price, stock_qty, low_stock_threshold
  )
  VALUES (
    v_garage_id, v_clean_name, p_category, p_selling_price, p_stock_qty, p_low_stock_threshold
  )
  RETURNING * INTO v_part;

  IF v_role = 'owner' THEN
    INSERT INTO public.inventory_part_costs (part_id, garage_id, buying_price, vendor_id)
    VALUES (v_part.id, v_garage_id, GREATEST(COALESCE(p_buying_price, 0), 0), p_vendor_id);
  ELSE
    INSERT INTO public.inventory_part_costs (part_id, garage_id, buying_price, vendor_id)
    VALUES (v_part.id, v_garage_id, 0, NULL);
  END IF;

  RETURN v_part;
END;
$$;

-- 5b. finalize_invoice
CREATE OR REPLACE FUNCTION public.finalize_invoice(
  p_job_card_id uuid,
  p_customer_id uuid,
  p_vehicle_id uuid,
  p_is_gst_bill boolean,
  p_discount_amount numeric,
  p_paid_amount numeric,
  p_payment_mode text,
  p_items jsonb,
  p_warranties jsonb DEFAULT '[]'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_garage_id uuid := public.get_my_garage_id();
  v_role text := public.get_my_role();
  v_staff_id uuid := public.get_my_staff_id();

  v_item jsonb;
  v_item_type text;
  v_part_id uuid;
  v_description text;
  v_qty numeric;
  v_unit_price numeric;
  v_is_customer_provided boolean;
  v_gst_rate numeric;
  v_line_subtotal numeric;
  v_line_tax numeric;

  v_parts_total numeric := 0;
  v_labor_total numeric := 0;
  v_tax_amount numeric := 0;
  v_subtotal numeric := 0;
  v_discount numeric := COALESCE(p_discount_amount, 0);
  v_paid numeric := COALESCE(p_paid_amount, 0);
  v_grand_total numeric := 0;
  v_balance_due numeric := 0;

  v_counter int;
  v_invoice_number text;
  v_invoice_id uuid;
  v_invoice_item_id uuid;
  v_buying_price numeric;

  v_warranty jsonb;
  v_w_part_name text;
  v_w_serial text;
  v_w_photo text;
  v_w_start date;
  v_w_expiry date;
  v_w_vendor text;
BEGIN
  IF v_garage_id IS NULL OR v_staff_id IS NULL OR v_role NOT IN ('owner', 'billing') THEN
    RAISE EXCEPTION 'Only active owner or billing staff can finalize invoices.';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'At least one invoice item is required.';
  END IF;

  IF p_warranties IS NOT NULL AND jsonb_typeof(p_warranties) <> 'array' THEN
    RAISE EXCEPTION 'Invalid warranties payload.';
  END IF;

  IF v_discount < 0 OR v_paid < 0 THEN
    RAISE EXCEPTION 'Discount and paid amount must be 0 or greater.';
  END IF;

  IF p_payment_mode IS NULL OR p_payment_mode NOT IN ('cash', 'upi', 'card', 'khata') THEN
    RAISE EXCEPTION 'Invalid payment mode.';
  END IF;

  -- Tenant ownership & duplicate invoice checks
  IF p_job_card_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.job_cards WHERE id = p_job_card_id AND garage_id = v_garage_id
    ) THEN
      RAISE EXCEPTION 'Job card not found in your garage.';
    END IF;

    IF EXISTS (
      SELECT 1 FROM public.invoices WHERE job_card_id = p_job_card_id
    ) THEN
      RAISE EXCEPTION 'Invoice already exists for this job card';
    END IF;
  END IF;

  IF p_customer_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.customers WHERE id = p_customer_id AND garage_id = v_garage_id
    ) THEN
      RAISE EXCEPTION 'Customer not found in your garage.';
    END IF;
  END IF;

  IF p_vehicle_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.vehicles WHERE id = p_vehicle_id AND garage_id = v_garage_id
    ) THEN
      RAISE EXCEPTION 'Vehicle not found in your garage.';
    END IF;
  END IF;

  -- Pass 1: Validate every line item and compute totals
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_item_type := v_item->>'item_type';
    v_part_id := NULLIF(trim(coalesce(v_item->>'part_id', '')), '')::uuid;
    v_description := trim(coalesce(v_item->>'description', ''));
    v_qty := (v_item->>'qty')::numeric;
    v_unit_price := (v_item->>'unit_price')::numeric;
    v_is_customer_provided := COALESCE((v_item->>'is_customer_provided')::boolean, false);
    v_gst_rate := COALESCE((v_item->>'gst_rate')::numeric, 0);

    IF v_item_type IS NULL OR v_item_type NOT IN ('part', 'labor', 'sublet') THEN
      RAISE EXCEPTION 'Invalid item type "%".', coalesce(v_item_type, '');
    END IF;

    IF length(v_description) < 1 THEN
      RAISE EXCEPTION 'Each line item requires a description.';
    END IF;

    IF v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'Each line item requires qty > 0.';
    END IF;

    IF v_unit_price IS NULL OR v_unit_price < 0 THEN
      RAISE EXCEPTION 'Each line item requires unit_price >= 0.';
    END IF;

    IF v_gst_rate < 0 THEN
      RAISE EXCEPTION 'GST rate cannot be negative.';
    END IF;

    IF v_part_id IS NOT NULL THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.inventory_parts WHERE id = v_part_id AND garage_id = v_garage_id
      ) THEN
        RAISE EXCEPTION 'Selected part "%" does not belong to your garage.', v_part_id;
      END IF;
    END IF;

    IF v_is_customer_provided THEN
      v_line_subtotal := 0;
      v_line_tax := 0;
    ELSE
      v_line_subtotal := round(v_qty * v_unit_price, 2);
      IF COALESCE(p_is_gst_bill, false) THEN
        v_line_tax := round(v_line_subtotal * (v_gst_rate / 100.0), 2);
      ELSE
        v_line_tax := 0;
      END IF;
    END IF;

    IF v_item_type = 'part' THEN
      v_parts_total := v_parts_total + v_line_subtotal;
    ELSE
      v_labor_total := v_labor_total + v_line_subtotal;
    END IF;

    v_tax_amount := v_tax_amount + v_line_tax;
  END LOOP;

  v_subtotal := v_parts_total + v_labor_total;

  IF v_discount > v_subtotal THEN
    RAISE EXCEPTION 'Discount cannot exceed pre-tax subtotal.';
  END IF;

  IF v_role = 'billing' AND v_discount > round(v_subtotal * 0.05, 2) THEN
    RAISE EXCEPTION 'Billing staff discount cannot exceed 5%%';
  END IF;

  v_grand_total := GREATEST((v_subtotal + v_tax_amount) - v_discount, 0);

  IF v_paid > v_grand_total THEN
    RAISE EXCEPTION 'Paid amount cannot exceed grand total.';
  END IF;

  v_balance_due := GREATEST(v_grand_total - v_paid, 0);

  IF v_paid < v_grand_total AND p_customer_id IS NULL THEN
    RAISE EXCEPTION 'Customer is required for Khata or partial payment';
  END IF;

  -- Atomically increment garage invoice counter
  UPDATE public.garages
  SET invoice_counter = invoice_counter + 1
  WHERE id = v_garage_id
  RETURNING invoice_counter INTO v_counter;

  v_invoice_number :=
    'INV-' || to_char(now() AT TIME ZONE 'Asia/Kolkata', 'YYYY') || '-' || lpad(v_counter::text, 4, '0');

  -- Insert invoice
  INSERT INTO public.invoices (
    garage_id,
    job_card_id,
    customer_id,
    vehicle_id,
    invoice_number,
    is_gst_bill,
    parts_total,
    labor_total,
    tax_amount,
    discount_amount,
    grand_total,
    paid_amount,
    payment_mode
  )
  VALUES (
    v_garage_id,
    p_job_card_id,
    p_customer_id,
    p_vehicle_id,
    v_invoice_number,
    COALESCE(p_is_gst_bill, false),
    v_parts_total,
    v_labor_total,
    v_tax_amount,
    v_discount,
    v_grand_total,
    v_paid,
    p_payment_mode
  )
  RETURNING id INTO v_invoice_id;

  -- Pass 2: Insert invoice_items, snapshot costs & deduct inventory stock
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_item_type := v_item->>'item_type';
    v_part_id := NULLIF(trim(coalesce(v_item->>'part_id', '')), '')::uuid;
    v_description := trim(coalesce(v_item->>'description', ''));
    v_qty := (v_item->>'qty')::numeric;
    v_is_customer_provided := COALESCE((v_item->>'is_customer_provided')::boolean, false);
    v_unit_price := CASE WHEN v_is_customer_provided THEN 0 ELSE (v_item->>'unit_price')::numeric END;
    v_gst_rate := CASE WHEN COALESCE(p_is_gst_bill, false) AND NOT v_is_customer_provided THEN COALESCE((v_item->>'gst_rate')::numeric, 0) ELSE 0 END;

    INSERT INTO public.invoice_items (
      garage_id,
      invoice_id,
      item_type,
      part_id,
      description,
      qty,
      unit_price,
      is_customer_provided,
      gst_rate
    )
    VALUES (
      v_garage_id,
      v_invoice_id,
      v_item_type,
      v_part_id,
      v_description,
      v_qty,
      v_unit_price,
      v_is_customer_provided,
      v_gst_rate
    )
    RETURNING id INTO v_invoice_item_id;

    IF v_item_type = 'part' AND NOT v_is_customer_provided AND v_part_id IS NOT NULL THEN
      SELECT COALESCE(buying_price, 0)
      INTO v_buying_price
      FROM public.inventory_part_costs
      WHERE part_id = v_part_id AND garage_id = v_garage_id;

      INSERT INTO public.invoice_item_costs (invoice_item_id, garage_id, buying_price_snapshot)
      VALUES (v_invoice_item_id, v_garage_id, COALESCE(v_buying_price, 0));

      UPDATE public.inventory_parts
      SET stock_qty = GREATEST(stock_qty - ceil(v_qty)::int, 0)
      WHERE id = v_part_id AND garage_id = v_garage_id;
    END IF;
  END LOOP;

  -- Insert warranties if provided
  FOR v_warranty IN SELECT * FROM jsonb_array_elements(COALESCE(p_warranties, '[]'::jsonb))
  LOOP
    v_w_part_name := trim(coalesce(v_warranty->>'part_name', ''));
    IF length(v_w_part_name) > 0 THEN
      v_w_serial := NULLIF(trim(coalesce(v_warranty->>'serial_number', '')), '');
      v_w_photo := NULLIF(trim(coalesce(v_warranty->>'warranty_card_photo_url', '')), '');
      v_w_start := COALESCE(NULLIF(trim(coalesce(v_warranty->>'start_date', '')), '')::date, (now() AT TIME ZONE 'Asia/Kolkata')::date);
      v_w_expiry := NULLIF(trim(coalesce(v_warranty->>'expiry_date', '')), '')::date;
      v_w_vendor := NULLIF(trim(coalesce(v_warranty->>'vendor_name', '')), '');

      INSERT INTO public.warranties (
        garage_id,
        vehicle_id,
        customer_id,
        invoice_id,
        part_name,
        serial_number,
        warranty_card_photo_url,
        start_date,
        expiry_date,
        vendor_name
      )
      VALUES (
        v_garage_id,
        p_vehicle_id,
        p_customer_id,
        v_invoice_id,
        v_w_part_name,
        v_w_serial,
        v_w_photo,
        v_w_start,
        v_w_expiry,
        v_w_vendor
      );
    END IF;
  END LOOP;

  -- Add unpaid balance to Customer Khata
  IF v_balance_due > 0 THEN
    UPDATE public.customers
    SET pending_dues = pending_dues + v_balance_due
    WHERE id = p_customer_id AND garage_id = v_garage_id;
  END IF;

  -- Mark linked Job Card as delivered
  IF p_job_card_id IS NOT NULL THEN
    UPDATE public.job_cards
    SET status = 'delivered',
        completed_at = COALESCE(completed_at, now())
    WHERE id = p_job_card_id AND garage_id = v_garage_id;
  END IF;

  INSERT INTO public.activity_logs (garage_id, staff_id, action, metadata)
  VALUES (
    v_garage_id,
    v_staff_id,
    'invoice_finalized',
    jsonb_build_object(
      'invoice_id', v_invoice_id,
      'invoice_number', v_invoice_number,
      'grand_total', v_grand_total,
      'paid_amount', v_paid
    )
  );

  RETURN jsonb_build_object(
    'invoice_id', v_invoice_id,
    'invoice_number', v_invoice_number,
    'grand_total', v_grand_total
  );
END;
$$;

-- 5c. delete_invoice_and_restore (Owner-Only Atomic Delete)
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

-- 5d. record_khata_payment
CREATE OR REPLACE FUNCTION public.record_khata_payment(
  p_customer_id uuid,
  p_amount numeric,
  p_payment_mode text,
  p_notes text DEFAULT NULL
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
  v_payment_id uuid;
BEGIN
  IF v_garage_id IS NULL OR v_staff_id IS NULL OR v_role NOT IN ('owner', 'billing') THEN
    RAISE EXCEPTION 'Only active owner or billing staff can record Khata payments.';
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Payment amount must be greater than 0.';
  END IF;

  IF p_payment_mode IS NULL OR p_payment_mode NOT IN ('cash', 'upi', 'card') THEN
    RAISE EXCEPTION 'Invalid payment mode. Allowed: cash, upi, card.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.customers WHERE id = p_customer_id AND garage_id = v_garage_id
  ) THEN
    RAISE EXCEPTION 'Customer not found in your garage.';
  END IF;

  INSERT INTO public.khata_payments (garage_id, customer_id, amount, payment_mode, notes, recorded_by)
  VALUES (v_garage_id, p_customer_id, p_amount, p_payment_mode, NULLIF(trim(coalesce(p_notes, '')), ''), v_staff_id)
  RETURNING id INTO v_payment_id;

  UPDATE public.customers
  SET pending_dues = GREATEST(pending_dues - p_amount, 0)
  WHERE id = p_customer_id AND garage_id = v_garage_id;

  INSERT INTO public.activity_logs (garage_id, staff_id, action, metadata)
  VALUES (
    v_garage_id,
    v_staff_id,
    'khata_payment_recorded',
    jsonb_build_object('payment_id', v_payment_id, 'customer_id', p_customer_id, 'amount', p_amount, 'mode', p_payment_mode)
  );

  RETURN v_payment_id;
END;
$$;

-- 5e. get_owner_today_profit (Owner-only IST day boundary)
CREATE OR REPLACE FUNCTION public.get_owner_today_profit()
RETURNS numeric
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_garage_id uuid := public.get_my_garage_id();
  v_role text := public.get_my_role();
  v_today_ist date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_revenue numeric := 0;
  v_cogs numeric := 0;
BEGIN
  IF v_garage_id IS NULL OR v_role <> 'owner' THEN
    RAISE EXCEPTION 'Only the garage owner can access profit metrics.';
  END IF;

  SELECT COALESCE(SUM(grand_total - tax_amount), 0)
  INTO v_revenue
  FROM public.invoices
  WHERE garage_id = v_garage_id
    AND (created_at AT TIME ZONE 'Asia/Kolkata')::date = v_today_ist;

  SELECT COALESCE(SUM(iic.buying_price_snapshot * ii.qty), 0)
  INTO v_cogs
  FROM public.invoice_item_costs iic
  JOIN public.invoice_items ii ON ii.id = iic.invoice_item_id
  JOIN public.invoices inv ON inv.id = ii.invoice_id
  WHERE inv.garage_id = v_garage_id
    AND iic.garage_id = v_garage_id
    AND (inv.created_at AT TIME ZONE 'Asia/Kolkata')::date = v_today_ist;

  RETURN COALESCE(v_revenue, 0) - COALESCE(v_cogs, 0);
END;
$$;

-- -----------------------------------------------------------------------------
-- 6. EXPLICIT GRANTS & POSTGREST SCHEMA RELOAD
-- -----------------------------------------------------------------------------

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated, service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated, service_role;

-- Keep strict revoke from anonymous/public on sensitive RPCs
REVOKE ALL ON FUNCTION public.add_part_on_the_fly(text, text, numeric, int, int, numeric, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.add_part_on_the_fly(text, text, numeric, int, int, numeric, uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.finalize_invoice(uuid, uuid, uuid, boolean, numeric, numeric, text, jsonb, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.finalize_invoice(uuid, uuid, uuid, boolean, numeric, numeric, text, jsonb, jsonb) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.delete_invoice_and_restore(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_invoice_and_restore(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.record_khata_payment(uuid, numeric, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_khata_payment(uuid, numeric, text, text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.get_owner_today_profit() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_owner_today_profit() TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
