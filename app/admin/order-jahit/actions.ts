"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { parseSewingCustomerPhone, sewingMeasurements, sewingStatuses } from "@/lib/sewing-order";
import { createClient } from "@/lib/supabase/server";
import { sewingSketchSchema } from "@/lib/sewing-sketch";

const orderSchema = z.object({
  orderId: z.uuid().optional(),
  customerId: z.union([z.uuid(), z.literal("")]),
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().max(30),
  estimatedDate: z.iso.date(),
  description: z.string().trim().min(2).max(1000),
  amount: z.coerce.number().int().positive().max(9999999999),
  deposit: z.coerce.number().int().nonnegative().max(9999999999).default(0),
});

export async function saveSewingOrder(form: FormData): Promise<string | null> {
  await requireAdmin();
  const order = orderSchema.safeParse(Object.fromEntries(form));
  if (!order.success) return "Periksa kembali nama, estimasi selesai, deskripsi, nominal, dan DP.";
  const { orderId, customerId, name, phone, estimatedDate, description, amount, deposit } = order.data;
  if (deposit > amount) return "DP tidak boleh melebihi nominal order.";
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
    p_deposit: deposit,
  };
  const { error } = await (orderId
    ? supabase.rpc("update_sewing_order", { ...args, p_order_id: orderId })
    : supabase.rpc("create_sewing_order", args));
  if (error) return "Order belum berhasil disimpan. Coba lagi.";
  for (const path of ["/admin/order-jahit", "/admin/member", "/admin/transaksi", "/admin", "/admin/laporan"]) revalidatePath(path);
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

export async function deleteSewingOrder(form: FormData): Promise<string | null> {
  await requireAdmin();
  const id = z.uuid().safeParse(form.get("id"));
  const status = z.enum(sewingStatuses).safeParse(form.get("status"));
  if (!id.success || !status.success) return "Data order tidak valid.";

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("delete_sewing_order", {
    p_order_id: id.data,
    p_expected_status: status.data,
  });
  if (error) return "Order belum berhasil dihapus. Coba lagi.";
  if (data === "STATUS_CHANGED") {
    revalidatePath("/admin/order-jahit");
    return "Status order sudah berubah. Tutup konfirmasi dan periksa status terbaru sebelum menghapus.";
  }
  if (data !== "OK") {
    revalidatePath("/admin/order-jahit");
    return "Order sudah tidak ada di daftar.";
  }

  for (const path of ["/admin/order-jahit", "/admin/transaksi", "/admin", "/admin/laporan"]) revalidatePath(path);
  return null;
}
