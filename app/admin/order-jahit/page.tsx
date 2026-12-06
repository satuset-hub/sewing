import Link from "next/link";
import { Plus } from "lucide-react";
import { SewingOrderForm } from "@/components/admin/sewing-order-form";
import { PageHeader } from "@/components/shared/page-header";
import { SubmitButton } from "@/components/shared/submit-button";
import { Button } from "@/components/ui/button";
import { RouteModal } from "@/components/ui/modal";
import { requireAdmin } from "@/lib/auth";
import { sewingMeasurements, sewingStatuses } from "@/lib/sewing-order";
import { createClient } from "@/lib/supabase/server";
import { formatDateID, formatRupiah } from "@/lib/utils";
import { updateSewingOrderStatus } from "./actions";

const statusColors = {
  HOLD: "bg-red-100 text-red-800",
  PROSES: "bg-yellow-100 text-yellow-900",
  SELESAI: "bg-green-100 text-green-800",
};

type Order = {
  id: string;
  estimated_date: string;
  description: string;
  amount: number;
  status: keyof typeof statusColors;
  measurements: Record<string, number>;
  sewing_customers: { name: string; phone: string | null } | null;
};

export default async function SewingOrdersPage({ searchParams }: {
  searchParams: Promise<{ tambah?: string; saved?: string; statusSaved?: string; error?: string }>;
}) {
  const [, params, supabase] = await Promise.all([requireAdmin(), searchParams, createClient()]);
  const { data, error } = await supabase.from("sewing_orders")
    .select("id,estimated_date,description,amount,status,measurements,sewing_customers(name,phone)")
    .order("created_at", { ascending: false });
  const orders = (data ?? []) as unknown as Order[];

  return <>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <PageHeader title="Order Jahit" />
      <Button asChild><Link href="/admin/order-jahit?tambah=1" scroll={false}><Plus className="size-4" />Tambah Order</Link></Button>
    </div>
    {(params.saved || params.statusSaved) && <p role="status" className="mb-4 rounded-xl bg-green-50 p-4 text-sm text-green-700">
      {params.saved ? "Order berhasil disimpan." : "Status order berhasil diperbarui."}
    </p>}
    {params.tambah === "1" && <RouteModal title="Tambah Order Jahit" closeHref="/admin/order-jahit"><SewingOrderForm /></RouteModal>}
    {params.error && <RouteModal title="Peringatan" closeHref="/admin/order-jahit"><p role="alert">Status order belum berhasil diperbarui.</p></RouteModal>}
    {error ? <p role="alert" className="text-danger">Daftar order belum dapat dimuat.</p>
      : orders.length === 0 ? <p className="rounded-2xl border bg-white p-6 text-muted">Belum ada order jahit.</p>
      : <div className="grid gap-4 lg:grid-cols-2">
        {orders.map((order) => <article key={order.id} className="rounded-2xl border bg-white p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">{order.sewing_customers?.name ?? "Customer"}</h2>
              {order.sewing_customers?.phone && <p className="text-sm text-muted">{order.sewing_customers.phone}</p>}
            </div>
            <span className={`rounded-full px-3 py-1 text-xs font-bold ${statusColors[order.status]}`}>{order.status}</span>
          </div>
          <p className="mt-3 whitespace-pre-wrap break-words text-sm">{order.description}</p>
          <p className="mt-3 text-sm text-muted">Estimasi selesai {formatDateID(order.estimated_date)}</p>
          <p className="mt-1 font-semibold">{formatRupiah(order.amount)}</p>
          {Object.keys(order.measurements).length > 0 && <details className="mt-4 border-t pt-3">
            <summary className="cursor-pointer font-semibold">Ukuran</summary>
            <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
              {sewingMeasurements.filter(([key]) => order.measurements[key] !== undefined).map(([key, label]) => <div key={key}>
                <dt className="text-muted">{label}</dt><dd className="font-semibold">{order.measurements[key]} cm</dd>
              </div>)}
            </dl>
          </details>}
          <form action={updateSewingOrderStatus} className="mt-4 flex flex-wrap items-end gap-2">
            <input type="hidden" name="id" value={order.id} />
            <label className="text-xs font-semibold">Status order
              <select key={order.status} name="status" defaultValue={order.status} className="mt-1 block h-9 rounded-xl border bg-white px-3 text-sm">
                {sewingStatuses.map((status) => <option key={status}>{status}</option>)}
              </select>
            </label>
            <SubmitButton size="sm" variant="secondary">Simpan status</SubmitButton>
          </form>
        </article>)}
      </div>}
  </>;
}
