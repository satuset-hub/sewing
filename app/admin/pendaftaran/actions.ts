"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export async function deleteRegistration(value: string): Promise<string | null> {
  await requireAdmin();
  const id = z.uuid().safeParse(value);
  if (!id.success) return "ID pendaftaran tidak valid.";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("delete_unpaid_registration", { p_id: id.data });
  if (error) return "Pendaftaran belum berhasil dihapus.";
  if (data === "HAS_HISTORY") return "Pendaftaran ini punya riwayat konfirmasi, pembayaran, atau kehadiran dan perlu dipertahankan.";
  if (data !== "OK" && data !== "NOT_FOUND") return "Pendaftaran belum berhasil dihapus.";
  for (const path of ["/admin", "/admin/pendaftaran", "/admin/pembayaran", "/admin/kalender", "/admin/laporan", "/member", "/member/kelas", "/kelas"]) {
    revalidatePath(path);
  }
  return null;
}
