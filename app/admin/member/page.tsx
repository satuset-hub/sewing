import Link from "next/link";
import { EditSewingCustomer } from "@/components/admin/edit-sewing-customer";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateID } from "@/lib/utils";

export default async function AdminMembers({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const [, params, supabase] = await Promise.all([requireAdmin(), searchParams, createClient()]);
  const q = params.q?.trim() ?? "";
  const needle = q.toLocaleLowerCase("id");
  const matches = (...values: (string | null)[]) =>
    !needle || values.some((value) => value?.toLocaleLowerCase("id").includes(needle));
  const [members, customers] = await Promise.all([
    supabase.from("profiles").select("id,full_name,username,email,phone,created_at,bookings(id,status)")
      .eq("role", "member").order("created_at", { ascending: false }),
    supabase.from("sewing_customers").select("id,name,phone,sewing_orders(description,created_at)")
      .order("name").order("id")
      .order("created_at", { referencedTable: "sewing_orders", ascending: false })
      .order("id", { referencedTable: "sewing_orders", ascending: false })
      .limit(1, { referencedTable: "sewing_orders" }),
  ]);
  const memberRows = (members.data ?? []).filter((member) => matches(member.full_name, member.username, member.email, member.phone));
  const customerRows = (customers.data ?? []).filter((customer) => matches(customer.name, customer.phone));

  return <>
    <PageHeader eyebrow="Kontak" title="Member & Customer" description="Daftar member kursus dan customer Order Jahit." />
    <form className="mb-5 flex max-w-lg gap-3">
      <Input name="q" defaultValue={q} aria-label="Cari member atau customer" placeholder="Cari nama, username, email, atau nomor HP" />
      <Button>Cari</Button>
    </form>
    <section className="mb-8">
      <h2 className="mb-3 text-lg font-bold">Member kursus</h2>
      <div className="overflow-x-auto rounded-2xl border bg-white">
        <table className="w-full min-w-[800px] text-left text-sm">
          <thead className="bg-cream text-xs text-muted"><tr>
            {["Nama", "Username", "Kontak", "Bergabung", "Booking", "Selesai", "Aksi"].map((label) => <th key={label} className="p-4">{label}</th>)}
          </tr></thead>
          <tbody>{memberRows.map((member) => <tr key={member.id} className="border-t">
            <td className="p-4 font-bold">{member.full_name}</td>
            <td className="p-4">{member.username}</td>
            <td className="p-4">{member.email}<p className="text-xs text-muted">{member.phone}</p></td>
            <td className="p-4">{formatDateID(member.created_at.slice(0, 10))}</td>
            <td className="p-4">{member.bookings.length}</td>
            <td className="p-4">{member.bookings.filter((booking) => booking.status === "COMPLETED").length}</td>
            <td className="p-4"><Link href={`/admin/member/${member.id}`} className="font-bold text-primary">Detail</Link></td>
          </tr>)}</tbody>
        </table>
        {members.error ? <p role="alert" className="p-4 text-sm text-danger">Daftar member belum dapat dimuat.</p>
          : !memberRows.length && <p className="p-4 text-sm text-muted">Tidak ada member yang cocok.</p>}
      </div>
    </section>
    <section>
      <h2 className="mb-3 text-lg font-bold">Customer Order Jahit</h2>
      <div className="overflow-x-auto rounded-2xl border bg-white">
        <table className="w-full min-w-[540px] text-left text-sm">
          <thead className="bg-cream text-xs text-muted"><tr>
            {["Nama", "Nomor HP", "Orderan Terakhir", "Tanggal", "Aksi"].map((label) => <th key={label} className="p-4">{label}</th>)}
          </tr></thead>
          <tbody>{customerRows.map((customer) => {
            const lastOrder = customer.sewing_orders?.[0];
            return <tr key={customer.id} className="border-t">
            <td className="p-4 font-bold">{customer.name}</td>
            <td className="p-4">{customer.phone
              ? <a href={`https://wa.me/${customer.phone}`} target="_blank" rel="noreferrer" className="whitespace-nowrap font-semibold text-primary underline">{customer.phone}</a>
              : "—"}</td>
              <td className="max-w-md p-4 whitespace-pre-wrap wrap-anywhere">{lastOrder?.description ?? "—"}</td>
              <td className="whitespace-nowrap p-4">{lastOrder ? formatDateID(new Date(lastOrder.created_at)) : "—"}</td>
              <td className="px-2 py-1"><EditSewingCustomer customer={{ id: customer.id, name: customer.name, phone: customer.phone }} /></td>
            </tr>;
          })}</tbody>
        </table>
        {customers.error ? <p role="alert" className="p-4 text-sm text-danger">Daftar customer belum dapat dimuat.</p>
          : !customerRows.length && <p className="p-4 text-sm text-muted">Tidak ada customer yang cocok.</p>}
      </div>
    </section>
  </>;
}
