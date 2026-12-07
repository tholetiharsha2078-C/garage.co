-- =============================================================================
-- Garage.co — Migration 007: Final Pre-Production Security & Schema Fixes
-- Safe to run multiple times (idempotent).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. CUSTOMER PORTAL ACTIVITY LOG COMPATIBILITY
-- -----------------------------------------------------------------------------
-- Ensure customer online estimate approvals can insert into activity_logs with staff_id = NULL.
ALTER TABLE public.activity_logs
  ALTER COLUMN staff_id DROP NOT NULL;

-- -----------------------------------------------------------------------------
-- 2. RESERVED SLUG PROTECTION IN create_garage_and_owner RPC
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
  v_reserved_slugs constant text[] := ARRAY[
    'login',
    'signup',
    'onboarding',
    'dashboard',
    'mechanic',
    'api',
    'admin',
    'settings',
    'auth',
    'public',
    'static',
    'assets',
    'favicon.ico',
    'manifest.webmanifest',
    'robots.txt',
    'sitemap.xml'
  ];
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

  -- 2. Normalize slug, block reserved routes, and verify uniqueness
  v_clean_slug := regexp_replace(lower(trim(coalesce(p_garage_slug, ''))), '[^a-z0-9-]+', '-', 'g');
  v_clean_slug := regexp_replace(v_clean_slug, '-{2,}', '-', 'g');
  v_clean_slug := trim(both '-' from v_clean_slug);

  IF length(v_clean_slug) < 2 OR v_clean_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' THEN
    RAISE EXCEPTION 'Invalid garage slug. Use lowercase letters, numbers, and hyphens only.';
  END IF;

  IF v_clean_slug = ANY (v_reserved_slugs) THEN
    RAISE EXCEPTION 'Slug "%" is reserved by Garage.co. Please choose another showroom URL.', v_clean_slug;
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

-- -----------------------------------------------------------------------------
-- 3. EXPLICIT GRANTS ACROSS ALL TABLES, SEQUENCES & PHASE 1-5 FUNCTIONS
-- -----------------------------------------------------------------------------

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated, service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.create_garage_and_owner(text, text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_garage_and_owner(text, text, text, text, text, text) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.convert_appointment_to_job_card(uuid, uuid, int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.convert_appointment_to_job_card(uuid, uuid, int) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
