export type StaffRole = 'owner' | 'billing' | 'mechanic';

export type LanguageCode = 'en' | 'hi' | 'kn';

export type VehicleType = '2W' | '4W';

export type JobStatus =
  | 'checked_in'
  | 'estimate_sent'
  | 'approved'
  | 'in_progress'
  | 'quality_check'
  | 'ready'
  | 'delivered';

export type JobItemType = 'part' | 'labor' | 'sublet';

export type ApprovalStatus = 'approved' | 'pending_customer';

export interface EnabledModules {
  sublet: boolean;
  petty_cash: boolean;
  commission: boolean;
  doc_reminders: boolean;
}

export const DEFAULT_ENABLED_MODULES: EnabledModules = {
  sublet: true,
  petty_cash: true,
  commission: true,
  doc_reminders: true,
};

export interface AutoWhatsAppSettings {
  service_reminders: boolean;
  doc_reminders: boolean;
  post_service_feedback: boolean;
}

export const DEFAULT_AUTO_WHATSAPP_SETTINGS: AutoWhatsAppSettings = {
  service_reminders: true,
  doc_reminders: true,
  post_service_feedback: true,
};

export interface Garage {
  id: string;
  name: string;
  slug: string;
  phone: string;
  address: string | null;
  gst_number: string | null;
  upi_id: string | null;
  plan_tier: 'basic' | 'pro';
  enabled_modules: EnabledModules;
  auto_whatsapp_settings: AutoWhatsAppSettings;
  created_at: string;
}

export interface StaffUser {
  id: string;
  garage_id: string;
  auth_user_id: string;
  name: string;
  phone: string;
  role: StaffRole;
  preferred_language: LanguageCode;
  commission_rate: number;
  is_active: boolean;
  created_at: string;
}

export interface StaffOption {
  id: string;
  name: string;
  phone: string;
  role: StaffRole;
  is_active: boolean;
}

export interface CustomerRecord {
  id: string;
  garage_id: string;
  name: string;
  phone: string;
}

export interface VehicleRecord {
  id: string;
  garage_id: string;
  customer_id: string;
  reg_number: string;
  type: VehicleType;
  brand_model: string;
  last_odometer: number;
  insurance_expiry: string | null;
  puc_expiry: string | null;
}

export interface JobCardRecord {
  id: string;
  garage_id: string;
  vehicle_id: string;
  assigned_mechanic_id: string | null;
  status: JobStatus;
  odometer_reading: number | null;
  customer_complaints: string | null;
  intake_media_urls: string[];
  mechanic_notes: string | null;
  completed_at: string | null;
  created_at: string;
  service_preset?: string | null;
  estimated_duration_mins?: number | null;
  work_started_at?: string | null;
  estimated_completion_at?: string | null;
  is_delayed?: boolean;
  delay_notified_at?: string | null;
}

export interface CollectionsLedgerEntry {
  id: string;
  date_ist: string;
  type:
    | 'invoice'
    | 'khata_payment'
    | 'parts_cost'
    | 'petty_expense'
    | 'sublet_cost'
    | 'mechanic_payout';
  category: string;
  description: string;
  payment_mode: string;
  amount: number;
  direction: 'in' | 'out';
}

export interface CollectionsReport {
  total_collection: number;
  cash_collection: number;
  upi_collection: number;
  card_collection: number;
  revenue_excl_gst: number;
  parts_buying_cost: number;
  petty_expenses_total: number;
  sublet_vendor_cost: number;
  mechanic_payouts_total: number;
  total_expenses: number;
  net_real_profit: number;
  pending_receivables: number;
  pending_payables: number;
  ledger: CollectionsLedgerEntry[];
}

export interface JobCardWithDetails extends JobCardRecord {
  vehicle: {
    id: string;
    reg_number: string;
    type: VehicleType;
    brand_model: string;
    insurance_expiry?: string | null;
    puc_expiry?: string | null;
    customer: {
      id: string;
      name: string;
      phone: string;
    } | null;
  } | null;
  mechanic: {
    id: string;
    name: string;
    phone: string;
  } | null;
}

export interface JobItemRecord {
  id: string;
  garage_id: string;
  job_card_id: string;
  item_type: JobItemType;
  part_id: string | null;
  description: string;
  qty: number;
  unit_price: number;
  is_customer_provided: boolean;
  approval_status: ApprovalStatus;
  created_at: string;
}

/** Mechanic-only projection: contains ZERO unit_price or monetary fields */
export interface MechanicJobItemRecord {
  id: string;
  job_card_id: string;
  item_type: JobItemType;
  part_id: string | null;
  description: string;
  qty: number;
  is_customer_provided: boolean;
  approval_status: ApprovalStatus;
  created_at: string;
}

export interface InventoryPartOption {
  id: string;
  part_name: string;
  category: '2W' | '4W' | 'both';
  selling_price: number;
  stock_qty: number;
  low_stock_threshold?: number;
}

export interface VendorRecord {
  id: string;
  garage_id: string;
  name: string;
  phone: string | null;
  type: 'parts_supplier' | 'sublet_partner';
  pending_payable: number;
  created_at: string;
}

export interface WarehousePartBilling {
  id: string;
  garage_id: string;
  part_name: string;
  category: '2W' | '4W' | 'both';
  selling_price: number;
  stock_qty: number;
  low_stock_threshold: number;
  created_at: string;
}

/** Owner-only warehouse projection with buying_price and vendor */
export interface WarehousePartOwner extends WarehousePartBilling {
  buying_price: number;
  vendor_id: string | null;
  vendor_name: string | null;
}

export interface WarrantyRecord {
  id: string;
  garage_id: string;
  vehicle_id: string | null;
  customer_id: string | null;
  invoice_id: string | null;
  part_name: string;
  serial_number: string | null;
  warranty_card_photo_url: string | null;
  start_date: string | null;
  expiry_date: string | null;
  vendor_name: string | null;
  created_at: string;
  vehicle?: {
    reg_number: string;
    brand_model: string;
  } | null;
  customer?: {
    name: string;
    phone: string;
  } | null;
}

export type PaymentMode = 'cash' | 'upi' | 'card' | 'khata';

export interface InvoiceRecord {
  id: string;
  garage_id: string;
  job_card_id: string | null;
  customer_id: string | null;
  vehicle_id: string | null;
  invoice_number: string;
  is_gst_bill: boolean;
  parts_total: number;
  labor_total: number;
  tax_amount: number;
  discount_amount: number;
  grand_total: number;
  paid_amount: number;
  payment_mode: PaymentMode;
  pdf_url: string | null;
  created_at: string;
  customer?: {
    id: string;
    name: string;
    phone: string;
  } | null;
  vehicle?: {
    id: string;
    reg_number: string;
    type: VehicleType;
    brand_model: string;
  } | null;
}

export interface InvoiceItemRecord {
  id: string;
  garage_id: string;
  invoice_id: string;
  item_type: JobItemType;
  part_id: string | null;
  description: string;
  qty: number;
  unit_price: number;
  is_customer_provided: boolean;
  gst_rate: number;
  created_at: string;
}

export interface KhataCustomerRecord {
  id: string;
  name: string;
  phone: string;
  pending_dues: number;
}

export type ReminderType =
  | 'service_due'
  | 'insurance_expiry'
  | 'puc_expiry'
  | 'warranty_expiry'
  | 'lost_customer'
  | 'post_service_feedback';

export interface ReminderLogRecord {
  id: string;
  garage_id: string;
  customer_id: string;
  vehicle_id: string | null;
  reminder_type: ReminderType;
  channel: 'whatsapp_manual' | 'whatsapp_auto';
  status: 'sent' | 'failed';
  sent_date_ist: string;
  sent_by: string | null;
  message_preview: string | null;
  created_at: string;
}

export interface DueReminderItem {
  key: string;
  reminderType: ReminderType;
  customerId: string;
  customerName: string;
  customerPhone: string;
  vehicleId: string | null;
  regNumber: string | null;
  brandModel: string | null;
  partName?: string | null;
  dueDate: string;
  daysDelta: number;
  sentToday: boolean;
}

export type SubletStatus = 'sent' | 'received' | 'billed';

export interface SubletJobRecord {
  id: string;
  garage_id: string;
  job_card_id: string | null;
  partner_name: string;
  partner_phone: string | null;
  description: string;
  customer_price: number;
  status: SubletStatus;
  sent_at: string;
  received_at: string | null;
  created_at: string;
  job_card?: {
    id: string;
    vehicle?: {
      reg_number: string;
      brand_model: string;
    } | null;
  } | null;
}

/** Owner-only sublet projection with vendor cost & payment flag */
export interface SubletJobOwnerRecord extends SubletJobRecord {
  vendor_id: string | null;
  vendor_name: string | null;
  vendor_cost: number;
  is_paid_to_vendor: boolean;
}

export interface PettyExpenseRecord {
  id: string;
  garage_id: string;
  title: string;
  amount: number;
  logged_by: string;
  created_at: string;
  staff_name?: string;
}

export interface CashboxSummary {
  cash_invoices: number;
  cash_khata: number;
  upi_card_collection: number;
  petty_expenses_total: number;
  actual_cash_in_drawer: number;
}

export interface MechanicCommissionRow {
  mechanic_id: string;
  mechanic_name: string;
  commission_rate: number;
  completed_jobs_count: number;
  total_labor_generated: number;
  commission_earned: number;
  total_paid: number;
}

export type Preset3dModel =
  | 'cruiser_bike'
  | 'sports_bike'
  | 'scooter'
  | 'hatchback'
  | 'sedan'
  | 'suv';

export type AppointmentStatus =
  | 'pending'
  | 'confirmed'
  | 'converted_to_job'
  | 'cancelled';

export interface AppointmentWithDetails {
  id: string;
  garage_id: string;
  customer_id: string;
  vehicle_id: string;
  requested_date: string;
  time_slot: 'morning' | 'afternoon';
  service_type: string | null;
  notes: string | null;
  status: AppointmentStatus;
  created_at: string;
  customer: {
    id: string;
    name: string;
    phone: string;
  } | null;
  vehicle: {
    id: string;
    reg_number: string;
    brand_model: string;
    type: VehicleType;
    last_odometer: number;
  } | null;
}

export interface ActivityLogRecord {
  id: string;
  garage_id: string;
  staff_id: string | null;
  action: string;
  metadata: Record<string, unknown>;
  created_at: string;
  staff_name: string;
  staff_role: StaffRole;
}

export function normalizeAutoWhatsAppSettings(
  raw: unknown
): AutoWhatsAppSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_AUTO_WHATSAPP_SETTINGS };
  }
  const obj = raw as Record<string, unknown>;
  return {
    service_reminders:
      typeof obj.service_reminders === 'boolean'
        ? obj.service_reminders
        : true,
    doc_reminders:
      typeof obj.doc_reminders === 'boolean' ? obj.doc_reminders : true,
    post_service_feedback:
      typeof obj.post_service_feedback === 'boolean'
        ? obj.post_service_feedback
        : true,
  };
}

/** Mechanic-only projection from mechanic_list_parts() RPC: NO prices */
export interface MechanicPartOption {
  id: string;
  part_name: string;
  category: '2W' | '4W' | 'both';
  stock_qty: number;
}

export interface GarageStaffContext {
  userId: string;
  email: string | null;
  staff: StaffUser;
  garage: Garage;
}

export function normalizeEnabledModules(raw: unknown): EnabledModules {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_ENABLED_MODULES };
  }
  const obj = raw as Record<string, unknown>;
  return {
    sublet: typeof obj.sublet === 'boolean' ? obj.sublet : true,
    petty_cash: typeof obj.petty_cash === 'boolean' ? obj.petty_cash : true,
    commission: typeof obj.commission === 'boolean' ? obj.commission : true,
    doc_reminders:
      typeof obj.doc_reminders === 'boolean' ? obj.doc_reminders : true,
  };
}
