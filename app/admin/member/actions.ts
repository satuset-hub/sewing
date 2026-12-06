"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { parseSewingCustomerPhone } from "@/lib/sewing-order";
import { createClient } from "@/lib/supabase/server";

const customerSchema = z.object({
  id: z.uuid(),
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().max(30),
});

export async function updateSewingCustomer(form: FormData): Promise<string | null> {
  await requireAdmin();
  const parsed = customerSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return "Periksa kembali nama dan nomor HP customer.";
  const { id, name, phone } = parsed.data;
  const normalizedPhone = parseSewingCustomerPhone(phone);
  if (normalizedPhone === undefined) return "Nomor HP belum valid.";

  const supabase = await createClient();
  const { data, error } = await supabase.from("sewing_customers")
    .update({ name, phone: normalizedPhone }).eq("id", id).select("id").maybeSingle();
  if (error?.code === "23505") return "Nama dan nomor HP ini sudah digunakan oleh customer lain.";
  if (error || !data) return "Customer belum berhasil diperbarui. Coba lagi.";

  for (const path of ["/admin/member", "/admin/order-jahit", "/admin"]) revalidatePath(path);
  return null;
}
