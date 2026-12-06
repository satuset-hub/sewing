"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { parseSewingCustomerPhone, sewingMeasurements, sewingStatuses, type SewingCustomer } from "@/lib/sewing-order";
import { createClient } from "@/lib/supabase/server";
import { sewingSketchSchema } from "@/lib/sewing-sketch";

export async function searchSewingCustomers(value: string): Promise<SewingCustomer[]> {
  await requireAdmin();
  const name = value.trim().slice(0, 100).replace(/[\\%_]/g, "\\$&");
  if (!name) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("sewing_customers").select("id,name,phone")
    .ilike("name", `%${name}%`).order("name").order("id").limit(12);
  if (error) throw new Error("Customer belum dapat dicari.");
  return data;
}

const orderSchema = z.object({
  orderId: z.uuid().optional(),
  customerId: z.union([z.uuid(), z.literal("")]),
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().max(30),
  estimatedDate: z.iso.date(),
  description: z.string().trim().min(2).max(1000),
  amount: z.coerce.number().int().positive().max(9999999999),
});

export async function saveSewingOrder(form: FormData): Promise<string | null> {
  await requireAdmin();
  const order = orderSchema.safeParse(Object.fromEntries(form));
  if (!order.success) return "Periksa kembali nama, estimasi selesai, deskripsi, dan nominal.";
  const { orderId, customerId, name, phone, estimatedDate, description, amount } = order.data;
  const normalizedPhone = parseSewingCustomerPhone(phone);
  if (normalizedPhone === undefined) {
    return "Nomor HP belum valid. Contoh format yang diterima: 0812039484, 62812039484, atau 812039484.";
  }
  const measurements: Record<string, number> = {};
  for (const [key, label] of sewingMeasurements) {
    const raw = form.get(key);
    if (raw === "" || raw === null) continue;
    const parsed = z.coerce.number().positive().max(1000).safeParse(raw);
    if (!parsed.success) return `Ukuran ${label} belum valid.`;
    measurements[key] = parsed.data;
  }
  const rawSketch = form.get("sketch");
  if (typeof rawSketch !== "string" || rawSketch.length > 400000) return "Sketsa terlalu besar atau tidak valid.";
  let sketch: unknown;
  try {
    sketch = JSON.parse(rawSketch);
  } catch {
    return "Sketsa tidak valid.";
  }
  const validatedSketch = sewingSketchSchema.safeParse(sketch);
  if (!validatedSketch.success) return "Sketsa tidak valid atau melebihi batas garis.";

  const supabase = await createClient();
  const args = {
    p_customer_id: customerId || null, p_name: name, p_phone: normalizedPhone,
    p_estimated_date: estimatedDate, p_description: description, p_amount: amount, p_measurements: measurements,
    p_sketch: validatedSketch.data,
  };
  const { error } = await (orderId
    ? supabase.rpc("update_sewing_order", { ...args, p_order_id: orderId })
    : supabase.rpc("create_sewing_order", args));
  if (error) return "Order belum berhasil disimpan. Coba lagi.";
  for (const path of ["/admin/order-jahit", "/admin/transaksi", "/admin", "/admin/laporan"]) revalidatePath(path);
  return null;
}

export async function updateSewingOrderStatus(form: FormData) {
  await requireAdmin();
  const id = z.uuid().safeParse(form.get("id"));
  const status = z.enum(sewingStatuses).safeParse(form.get("status"));
  if (!id.success || !status.success) redirect("/admin/order-jahit?error=1");
  const supabase = await createClient();
  const { data, error } = await supabase.from("sewing_orders").update({ status: status.data })
    .eq("id", id.data).select("id").maybeSingle();
  if (error || !data) redirect(`/admin/order-jahit?error=1#order-${id.data}`);
  for (const path of ["/admin/order-jahit", "/admin/transaksi", "/admin", "/admin/laporan"]) revalidatePath(path);
  redirect(`/admin/order-jahit?statusSaved=1#order-${id.data}`);
}
