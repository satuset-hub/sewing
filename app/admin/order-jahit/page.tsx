import Link from "next/link";
import { ChevronRight, Pencil, Plus } from "lucide-react";
import { z } from "zod";
import { SewingOrderForm } from "@/components/admin/sewing-order-form";
import { DeleteSewingOrder } from "@/components/admin/delete-sewing-order";
import { SewingStatusButtons } from "@/components/admin/sewing-status-buttons";
import { SewingSketchDrawing } from "@/components/admin/sewing-sketch-drawing";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { ModalButton, RouteModal } from "@/components/ui/modal";
import { requireAdmin } from "@/lib/auth";
import { sewingMeasurementGroups, type SewingOrder } from "@/lib/sewing-order";
import { sketchLabels, sketchTemplates } from "@/lib/sewing-sketch";
import { createClient } from "@/lib/supabase/server";
import { formatDateID, formatRupiah } from "@/lib/utils";
import { updateSewingOrderStatus } from "./actions";

function CustomerPhone({ phone }: { phone?: string | null }) {
  if (!phone) return null;
  return <a href={`https://wa.me/${phone}`} target="_blank" rel="noreferrer"
    className="relative z-10 whitespace-nowrap text-sm text-primary underline underline-offset-2"
    aria-label={`Buka WhatsApp ${phone}`}>({phone})</a>;
}

function OrderDetail({ order }: { order: SewingOrder }) {
  const sketches = sketchTemplates.filter((template) => order.sketch?.[template]?.length);
  return <div className="space-y-4">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <p className="font-bold">{order.sewing_customers?.name ?? "Customer"}</p>
        <CustomerPhone phone={order.sewing_customers?.phone} />
      </div>
    </div>
    <p className="whitespace-pre-wrap wrap-anywhere text-sm">{order.description}</p>
    <div className="flex flex-wrap items-end justify-between gap-2 border-b pb-4">
      <div>
        <p className="font-semibold">{formatRupiah(order.amount)}</p>
        {order.deposit > 0 && <p className="mt-1 text-sm text-muted">
          DP {formatRupiah(order.deposit)} · {order.status === "SELESAI" ? "Pelunasan" : "Sisa"} {formatRupiah(Number(order.amount) - Number(order.deposit))}
        </p>}
      </div>
      <p className="text-sm text-muted">Estimasi selesai {formatDateID(order.estimated_date)}</p>
    </div>
    {sketches.length > 0 && <section>
      <h3 className="mb-2 font-semibold">Sketsa Model</h3>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {sketches.map((template) => <figure key={template} className="rounded-xl border bg-white p-2">
          <SewingSketchDrawing template={template} strokes={order.sketch[template] ?? []}
            className="mx-auto block h-auto w-full max-w-40" aria-label={sketchLabels[template]} />
          <figcaption className="text-center text-xs text-muted">{sketchLabels[template]}</figcaption>
        </figure>)}
      </div>
    </section>}
    {sewingMeasurementGroups.map(({ title, fields }) => {
      const filled = fields.filter(([key]) => order.measurements[key] != null);
      if (!filled.length) return null;
      return <section key={title}>
        <h3 className="mb-2 font-semibold">{title}</h3>
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          {filled.map(([key, label]) => <div key={key}>
            <dt className="text-muted">{label}</dt>
            <dd className="font-semibold">{order.measurements[key]} cm</dd>
          </div>)}
        </dl>
      </section>;
    })}
  </div>;
}

export default async function SewingOrdersPage({ searchParams }: {
  searchParams: Promise<{ tambah?: string; edit?: string; detail?: string; saved?: string; statusSaved?: string; error?: string }>;
}) {
  const [, params, supabase] = await Promise.all([requireAdmin(), searchParams, createClient()]);
  const requestedOrder = z.uuid().safeParse(params.edit ?? params.detail);
  const [{ data, error }, selected] = await Promise.all([
    supabase.from("sewing_orders")
      .select("id,created_at,estimated_date,description,amount,status,sewing_customers(name,phone)")
      .order("created_at", { ascending: false }),
    requestedOrder.success ? supabase.from("sewing_orders")
      .select("id,estimated_date,description,amount,deposit,status,measurements,sketch,sewing_customers(id,name,phone)")
      .eq("id", requestedOrder.data).maybeSingle() : null,
  ]);
  const orders = (data ?? []) as unknown as (Pick<SewingOrder, "id" | "estimated_date" | "description" | "amount" | "status"> & {
    created_at: string;
    sewing_customers: Pick<NonNullable<SewingOrder["sewing_customers"]>, "name" | "phone"> | null;
  })[];
  const selectedOrder = selected?.data as unknown as SewingOrder | null | undefined;
  const editing = params.edit ? selectedOrder : null;
  const detail = params.detail === selectedOrder?.id ? selectedOrder : null;
  const detailHref = detail ? `/admin/order-jahit?detail=${detail.id}` : "/admin/order-jahit";

  return <>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <PageHeader title="Order Jahit" />
      <ModalButton wide key={params.saved} title="Tambah Order Jahit" label="Tambah Order" icon={<Plus className="size-4" />}>
        <SewingOrderForm />
      </ModalButton>
    </div>
    {(params.saved || params.statusSaved) && <p role="status" className="mb-4 rounded-xl bg-green-50 p-4 text-sm text-green-700">
      {params.saved ? "Order berhasil disimpan." : "Status order berhasil diperbarui."}
    </p>}
    {params.tambah === "1" && <RouteModal wide title="Tambah Order Jahit" closeHref="/admin/order-jahit" dismissOnBackdrop={false}><SewingOrderForm /></RouteModal>}
    {editing && <RouteModal wide key={`edit-${editing.id}`} title="Edit Order Jahit" closeHref={detailHref} dismissOnBackdrop={false}>
      <SewingOrderForm order={editing} />
    </RouteModal>}
    {detail && !editing && !params.error && <RouteModal key={`detail-${detail.id}`} title="Detail Order Jahit" closeHref="/admin/order-jahit">
      <OrderDetail order={detail} />
    </RouteModal>}
    {(params.error || (requestedOrder.success && !selectedOrder)) && <RouteModal compact title="Peringatan" closeHref={detailHref}>
      <p role="alert">{params.error ? "Status order belum berhasil diperbarui." : "Detail order belum dapat dimuat."}</p>
    </RouteModal>}
    {error ? <p role="alert" className="text-danger">Daftar order belum dapat dimuat.</p>
      : orders.length === 0 ? <p className="rounded-2xl border bg-white p-6 text-muted">Belum ada order jahit.</p>
      : <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,28rem),32rem))] gap-3">
        {orders.map((order) => <article id={`order-${order.id}`} key={order.id}
          className="flex min-w-0 scroll-mt-16 flex-col gap-1 rounded-2xl border bg-white p-3 transition hover:border-primary">
          <div className="mb-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
              <h2 className="min-w-0 wrap-anywhere text-sm font-bold">
                {order.sewing_customers?.name ?? "Customer"}
              </h2>
              <CustomerPhone phone={order.sewing_customers?.phone} />
            </div>
            <div className="ml-auto flex shrink-0 items-center gap-1.5">
              <form action={updateSewingOrderStatus}>
                <input type="hidden" name="id" value={order.id} />
                <SewingStatusButtons status={order.status} />
              </form>
              <div className="flex items-center">
                <Button asChild variant="ghost" size="icon" className="h-11 w-8">
                  <Link href={`/admin/order-jahit?edit=${order.id}`} prefetch={false} scroll={false}
                    aria-haspopup="dialog" aria-label="Edit order" title="Edit order">
                    <Pencil className="size-4" aria-hidden="true" />
                  </Link>
                </Button>
                <DeleteSewingOrder id={order.id} customer={order.sewing_customers?.name ?? "Customer"} status={order.status} />
              </div>
            </div>
          </div>
          <Link href={`/admin/order-jahit?detail=${order.id}`} prefetch={false} scroll={false}
            aria-haspopup="dialog" aria-label={`Detail order ${order.sewing_customers?.name ?? "customer"}`}
            className="flex min-h-11 flex-1 flex-col rounded-xl p-1 text-sm touch-manipulation hover:bg-cream focus-visible:outline-2">
            <p className="line-clamp-2 whitespace-pre-wrap wrap-anywhere text-muted">{order.description}</p>
            <div className="mt-auto flex flex-wrap items-end justify-between gap-x-3 gap-y-1 pt-2">
              <p className="font-semibold">{formatRupiah(order.amount)}</p>
              <div className="ml-auto flex items-end gap-2">
                <div className="space-y-0.5 text-right text-xs">
                  <p className="whitespace-nowrap text-muted">Tanggal order: {formatDateID(new Date(order.created_at))}</p>
                  <p className="whitespace-nowrap text-orange-700">Estimasi Selesai: {formatDateID(order.estimated_date)}</p>
                </div>
                <ChevronRight className="size-4 shrink-0 text-primary" aria-hidden="true" />
              </div>
            </div>
          </Link>
        </article>)}
      </div>}
  </>;
}
