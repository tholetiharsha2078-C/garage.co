import { redirect } from 'next/navigation';
import { createClient } from '@/utils/supabase/server';
import { getGarageStaffContext } from '@/utils/supabase/auth-context';
import { WarehouseView } from '@/components/warehouse/WarehouseView';
import type {
  VendorRecord,
  WarehousePartBilling,
  WarehousePartOwner,
  WarrantyRecord,
} from '@/types/database';

export default async function WarehousePage() {
  const ctx = await getGarageStaffContext();
  if (!ctx) {
    redirect('/onboarding');
  }
  const { garage, staff } = ctx;

  if (staff.role === 'mechanic') {
    redirect('/mechanic');
  }

  const supabase = await createClient();

  const isOwner = staff.role === 'owner';

  const [partsRes, warrantiesRes, costsRes, vendorsRes] = await Promise.all([
    supabase
      .from('inventory_parts')
      .select(
        'id, garage_id, part_name, category, selling_price, stock_qty, low_stock_threshold, created_at'
      )
      .eq('garage_id', garage.id)
      .order('part_name', { ascending: true }),
    supabase
      .from('warranties')
      .select(
        `
        id, garage_id, vehicle_id, customer_id, invoice_id, part_name, serial_number,
        warranty_card_photo_url, start_date, expiry_date, vendor_name, created_at,
        vehicle:vehicles(reg_number, brand_model),
        customer:customers(name, phone)
      `
      )
      .eq('garage_id', garage.id)
      .order('created_at', { ascending: false }),
    // SECURITY: inventory_part_costs and vendors are queried ONLY for owner
    isOwner
      ? supabase
          .from('inventory_part_costs')
          .select('part_id, buying_price, vendor_id')
          .eq('garage_id', garage.id)
      : Promise.resolve({ data: null }),
    isOwner
      ? supabase
          .from('vendors')
          .select('id, garage_id, name, phone, type, pending_payable, created_at')
          .eq('garage_id', garage.id)
          .order('name', { ascending: true })
      : Promise.resolve({ data: null }),
  ]);

  const baseParts: WarehousePartBilling[] = (partsRes.data ?? []).map((p) => ({
    id: p.id,
    garage_id: p.garage_id,
    part_name: p.part_name,
    category: p.category as WarehousePartBilling['category'],
    selling_price: Number(p.selling_price ?? 0),
    stock_qty: Number(p.stock_qty ?? 0),
    low_stock_threshold: Number(p.low_stock_threshold ?? 5),
    created_at: p.created_at,
  }));

  const warranties: WarrantyRecord[] = (warrantiesRes.data ?? []).map((w) => {
    const v = Array.isArray(w.vehicle) ? w.vehicle[0] : w.vehicle;
    const c = Array.isArray(w.customer) ? w.customer[0] : w.customer;
    return {
      id: w.id,
      garage_id: w.garage_id,
      vehicle_id: w.vehicle_id,
      customer_id: w.customer_id,
      invoice_id: w.invoice_id,
      part_name: w.part_name,
      serial_number: w.serial_number,
      warranty_card_photo_url: w.warranty_card_photo_url,
      start_date: w.start_date,
      expiry_date: w.expiry_date,
      vendor_name: w.vendor_name,
      created_at: w.created_at,
      vehicle: v
        ? { reg_number: v.reg_number, brand_model: v.brand_model }
        : null,
      customer: c ? { name: c.name, phone: c.phone } : null,
    };
  });

  // SECURITY: inventory_part_costs and vendors are queried ONLY for owner
  if (isOwner) {
    const vendors: VendorRecord[] = (vendorsRes.data ?? []).map((v) => ({
      id: v.id,
      garage_id: v.garage_id,
      name: v.name,
      phone: v.phone,
      type: v.type as VendorRecord['type'],
      pending_payable: Number(v.pending_payable ?? 0),
      created_at: v.created_at,
    }));

    const vendorNameById = new Map(vendors.map((v) => [v.id, v.name]));
    const costByPartId = new Map(
      (costsRes.data ?? []).map((c) => [c.part_id, c])
    );

    const ownerParts: WarehousePartOwner[] = baseParts.map((part) => {
      const cost = costByPartId.get(part.id);
      const vid = cost?.vendor_id ?? null;
      return {
        ...part,
        buying_price: Number(cost?.buying_price ?? 0),
        vendor_id: vid,
        vendor_name: vid ? (vendorNameById.get(vid) ?? null) : null,
      };
    });

    return (
      <WarehouseView
        garageId={garage.id}
        role={staff.role}
        initialParts={ownerParts}
        initialWarranties={warranties}
        initialVendors={vendors}
      />
    );
  }

  return (
    <WarehouseView
      garageId={garage.id}
      role={staff.role}
      initialParts={baseParts}
      initialWarranties={warranties}
    />
  );
}
