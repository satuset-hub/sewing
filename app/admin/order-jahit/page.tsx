import Link from "next/link";
import { Pencil, Plus } from "lucide-react";
import { SewingOrderForm } from "@/components/admin/sewing-order-form";
import { SewingStatusButtons } from "@/components/admin/sewing-status-buttons";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { ModalButton, RouteModal } from "@/components/ui/modal";
import { requireAdmin } from "@/lib/auth";
import { sewingMeasurements, type SewingOrder } from "@/lib/sewing-order";
import { createClient } from "@/lib/supabase/server";
import { formatDateID, formatRupiah } from "@/lib/utils";
import { updateSewingOrderStatus } from "./actions";

export default async function SewingOrdersPage({ searchParams }: {
  searchParams: Promise<{ tambah?: string; edit?: string; saved?: string; statusSaved?: string; error?: string }>;
}) {
  const [, params, supabase] = await Promise.all([requireAdmin(), searchParams, createClient()]);
  const { data, error } = await supabase.from("sewing_orders")
    .select("id,estimated_date,description,amount,status,measurements,sewing_customers(id,name,phone)")
    .order("created_at", { ascending: false });
  const orders = (data ?? []) as unknown as SewingOrder[];
  const editing = orders.find((order) => order.id === params.edit);

  return <>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <PageHeader title="Order Jahit" />
      <ModalButton key={params.saved} title="Tambah Order Jahit" label="Tambah Order" icon={<Plus className="size-4" />}>
        <SewingOrderForm />
      </ModalButton>
    </div>
    {(params.saved || params.statusSaved) && <p role="status" className="mb-4 rounded-xl bg-green-50 p-4 text-sm text-green-700">
      {params.saved ? "Order berhasil disimpan." : "Status order berhasil diperbarui."}
    </p>}
    {params.tambah === "1" && <RouteModal title="Tambah Order Jahit" closeHref="/admin/order-jahit" dismissOnBackdrop={false}><SewingOrderForm /></RouteModal>}
    {editing && <RouteModal key={editing.id} title="Edit Order Jahit" closeHref="/admin/order-jahit" dismissOnBackdrop={false}>
      <SewingOrderForm order={editing} />
    </RouteModal>}
    {params.error && <RouteModal title="Peringatan" closeHref="/admin/order-jahit"><p role="alert">Status order belum berhasil diperbarui.</p></RouteModal>}
    {error ? <p role="alert" className="text-danger">Daftar order belum dapat dimuat.</p>
      : orders.length === 0 ? <p className="rounded-2xl border bg-white p-6 text-muted">Belum ada order jahit.</p>
      : <div className="grid gap-4 lg:grid-cols-2">
        {orders.map((order) => <article id={`order-${order.id}`} key={order.id} className="scroll-mt-16 rounded-2xl border bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">{order.sewing_customers?.name ?? "Customer"}</h2>
              {order.sewing_customers?.phone && <p className="text-sm text-muted">{order.sewing_customers.phone}</p>}
            </div>
            <div className="ml-auto flex items-center gap-1">
              <form action={updateSewingOrderStatus}>
                <input type="hidden" name="id" value={order.id} />
                <SewingStatusButtons status={order.status} />
              </form>
              <Button asChild variant="ghost" size="icon">
                <Link href={`/admin/order-jahit?edit=${order.id}`} prefetch={false} scroll={false} aria-label="Edit order" title="Edit order">
                  <Pencil className="size-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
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
        </article>)}
      </div>}
  </>;
}
