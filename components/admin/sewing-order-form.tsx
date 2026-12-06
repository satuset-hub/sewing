"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveSewingOrder, searchSewingCustomers } from "@/app/admin/order-jahit/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { sewingMeasurementGroups, type SewingCustomer, type SewingOrder } from "@/lib/sewing-order";
import { SewingSketchPanel } from "./sewing-sketch-panel";

export function SewingOrderForm({ order }: { order?: SewingOrder }) {
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const [name, setName] = useState(order?.sewing_customers?.name ?? "");
  const [phone, setPhone] = useState(order?.sewing_customers?.phone ?? "");
  const [selected, setSelected] = useState<SewingCustomer | null>(order?.sewing_customers ?? null);
  const [results, setResults] = useState<{ query: string; customers: SewingCustomer[] }>();
  const query = name.trim();

  useEffect(() => {
    if (selected || !query) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      void searchSewingCustomers(query).then(
        (customers) => { if (!cancelled) setResults({ query, customers }); },
        () => { if (!cancelled) setResults(undefined); },
      );
    }, 220);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [query, selected]);

  const suggestions = !selected && query && results?.query === query ? results.customers : [];

  return <form className="grid gap-4" onSubmit={(event) => {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    setError("");
    startTransition(async () => {
      try {
        const message = await saveSewingOrder(data);
        if (message) setError(message);
        else router.push(`/admin/order-jahit?saved=${crypto.randomUUID()}`);
      } catch {
        setError("Order belum berhasil disimpan. Coba lagi.");
      }
    });
  }}>
    {order && <input type="hidden" name="orderId" value={order.id} />}
    <input type="hidden" name="customerId" value={selected?.id ?? ""} />
    {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    <div className="grid gap-4 @min-[40rem]:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)]">
    <div className="modal-form-grid min-w-0">
    <div>
      <label htmlFor="sewing-customer" className="block text-sm font-semibold">Nama Customer</label>
      <Input id="sewing-customer" name="name" className="mt-1" value={name} onChange={(event) => {
        if (selected) setPhone("");
        setSelected(null);
        setName(event.target.value);
      }} autoComplete="off" minLength={2} maxLength={100} required />
      {suggestions.length > 0 && <ul aria-label="Customer ditemukan" className="mt-1 max-h-44 overflow-y-auto rounded-xl border bg-white">
        {suggestions.map((customer) => <li key={customer.id}>
          <button type="button" className="w-full px-3 py-2 text-left text-sm hover:bg-cream" onClick={() => {
            setSelected(customer);
            setName(customer.name);
            setPhone(customer.phone ?? "");
          }}>{customer.name}{customer.phone && <span className="ml-2 text-muted">{customer.phone}</span>}</button>
        </li>)}
      </ul>}
    </div>
    <label className="text-sm font-semibold">No. HP
      <Input className="mt-1" name="phone" type="tel" maxLength={30} value={phone} readOnly={Boolean(selected?.phone)} onChange={(event) => setPhone(event.target.value)} />
    </label>
    <div className="modal-form-wide modal-form-grid">
      <label className="text-sm font-semibold">Nominal Order (Rp)
        <Input className="mt-1" name="amount" type="number" inputMode="numeric" min={1} max={9999999999} step={1} defaultValue={order?.amount} required />
      </label>
      <label className="text-sm font-semibold">Estimasi Selesai
        <Input className="mt-1" name="estimatedDate" type="date" defaultValue={order?.estimated_date} required />
      </label>
    </div>
    <label className="modal-form-wide text-sm font-semibold">Deskripsi Orderan
      <textarea className="mt-1 w-full rounded-xl border bg-white p-3" name="description" rows={3} minLength={2} maxLength={1000} defaultValue={order?.description} required />
    </label>
    {sewingMeasurementGroups.map(({ title, fields }) => <fieldset key={title} className="modal-form-wide border-0 pt-2">
      <legend className="bg-transparent text-sm font-semibold text-muted">{title} (cm)</legend>
      <div className="modal-form-grid">
        {fields.map(([key, label]) => <label key={key} className="flex min-w-0 flex-col justify-end text-sm font-semibold">{label}
          <Input className="mt-1" name={key} type="number" inputMode="decimal" min="0.01" max="1000" step="0.01" defaultValue={order?.measurements[key]} />
        </label>)}
      </div>
    </fieldset>)}
    </div>
    <SewingSketchPanel initialSketch={order?.sketch} />
    </div>
    <div className="flex justify-end">
      <Button type="submit" disabled={pending}>{pending ? "Menyimpan…" : "Simpan order"}</Button>
    </div>
  </form>;
}
