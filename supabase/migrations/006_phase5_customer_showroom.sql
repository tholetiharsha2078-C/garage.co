-- =============================================================================
-- Garage.co — Phase 5: 3D Customer Showroom, Appointments & Audit Refinements
-- Safe to run multiple times (idempotent).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. PERFORMANCE INDEXES & SCHEMA REFINEMENTS
-- -----------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_appointments_garage_status
  ON public.appointments (garage_id, status);

CREATE INDEX IF NOT EXISTS idx_garages_slug
  ON public.garages (slug);

ALTER TABLE public.appointments
  ADD COLUMN IF NOT EXISTS notes text;

-- Allow customer self-service audit entries (e.g., online estimate approval)
-- to record NULL staff_id while keeping garage-scoped owner visibility.
ALTER TABLE public.activity_logs
  ALTER COLUMN staff_id DROP NOT NULL;

-- -----------------------------------------------------------------------------
-- 2. APPOINTMENTS RLS HARDENING (Owner + Billing full CRUD, Zero Mechanic/Anon)
-- -----------------------------------------------------------------------------

ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "appointments_select_office" ON public.appointments;
DROP POLICY IF EXISTS "appointments_insert_office" ON public.appointments;
DROP POLICY IF EXISTS "appointments_update_office" ON public.appointments;
DROP POLICY IF EXISTS "appointments_delete_owner" ON public.appointments;
DROP POLICY IF EXISTS "appointments_delete_office" ON public.appointments;

CREATE POLICY "appointments_select_office"
  ON public.appointments FOR SELECT
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  );

CREATE POLICY "appointments_insert_office"
  ON public.appointments FOR INSERT
  TO authenticated
  WITH CHECK (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  );

CREATE POLICY "appointments_update_office"
  ON public.appointments FOR UPDATE
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  )
  WITH CHECK (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  );

CREATE POLICY "appointments_delete_office"
  ON public.appointments FOR DELETE
  TO authenticated
  USING (
    garage_id = public.get_my_garage_id()
    AND public.get_my_role() IN ('owner', 'billing')
  );

-- -----------------------------------------------------------------------------
-- 3. ATOMIC APPOINTMENT -> JOB CARD CONVERSION RPC
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.convert_appointment_to_job_card(
  p_appointment_id uuid,
  p_assigned_mechanic_id uuid DEFAULT NULL,
  p_odometer_reading int DEFAULT NULL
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
  v_appt public.appointments%ROWTYPE;
  v_vehicle public.vehicles%ROWTYPE;
  v_job_id uuid;
  v_complaints text;
  v_odometer int;
BEGIN
  IF v_garage_id IS NULL OR v_staff_id IS NULL OR v_role NOT IN ('owner', 'billing') THEN
    RAISE EXCEPTION 'Only owner or billing staff can convert appointments.';
  END IF;

  SELECT *
  INTO v_appt
  FROM public.appointments
  WHERE id = p_appointment_id
    AND garage_id = v_garage_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Appointment not found in your garage.';
  END IF;

  IF v_appt.status NOT IN ('pending', 'confirmed') THEN
    RAISE EXCEPTION 'Appointment status "%" cannot be converted.', v_appt.status;
  END IF;

  IF p_assigned_mechanic_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.staff_users
      WHERE id = p_assigned_mechanic_id
        AND garage_id = v_garage_id
        AND is_active = true
    ) THEN
      RAISE EXCEPTION 'Assigned mechanic not found in your garage.';
    END IF;
  END IF;

  SELECT *
  INTO v_vehicle
  FROM public.vehicles
  WHERE id = v_appt.vehicle_id
    AND garage_id = v_garage_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Linked vehicle not found in your garage.';
  END IF;

  v_odometer := COALESCE(p_odometer_reading, v_vehicle.last_odometer, 0);
  IF v_odometer < 0 THEN
    v_odometer := 0;
  END IF;

  v_complaints := trim(
    concat_ws(
      E'\n',
      CASE
        WHEN coalesce(trim(v_appt.service_type), '') <> ''
          THEN 'Booked Service: ' || trim(v_appt.service_type)
        ELSE 'Customer Portal Booking'
      END,
      'Slot: ' || to_char(v_appt.requested_date, 'DD Mon YYYY') || ' (' || initcap(v_appt.time_slot) || ')',
      CASE
        WHEN coalesce(trim(v_appt.notes), '') <> ''
          THEN 'Notes: ' || trim(v_appt.notes)
        ELSE NULL
      END
    )
  );

  INSERT INTO public.job_cards (
    garage_id,
    vehicle_id,
    assigned_mechanic_id,
    status,
    odometer_reading,
    customer_complaints,
    intake_media_urls
  )
  VALUES (
    v_garage_id,
    v_appt.vehicle_id,
    p_assigned_mechanic_id,
    'checked_in',
    v_odometer,
    v_complaints,
    '{}'::text[]
  )
  RETURNING id INTO v_job_id;

  UPDATE public.appointments
  SET status = 'converted_to_job'
  WHERE id = v_appt.id
    AND garage_id = v_garage_id;

  INSERT INTO public.activity_logs (garage_id, staff_id, action, metadata)
  VALUES (
    v_garage_id,
    v_staff_id,
    'Converted appointment to job card',
    jsonb_build_object(
      'appointment_id', v_appt.id,
      'job_card_id', v_job_id,
      'vehicle_id', v_appt.vehicle_id,
      'service_type', v_appt.service_type
    )
  );

  RETURN v_job_id;
END;
$$;

REVOKE ALL ON FUNCTION public.convert_appointment_to_job_card(uuid, uuid, int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.convert_appointment_to_job_card(uuid, uuid, int) TO authenticated;

NOTIFY pgrst, 'reload schema';
