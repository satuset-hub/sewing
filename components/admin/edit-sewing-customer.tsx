"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Pencil } from "lucide-react";
import { updateSewingCustomer } from "@/app/admin/member/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import type { SewingCustomer } from "@/lib/sewing-order";

export function EditSewingCustomer({ customer }: { customer: SewingCustomer }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && dialog && !dialog.open) dialog.showModal();
  }, [open]);

  return <>
    <Button type="button" variant="ghost" size="icon" className="size-11 text-primary"
      aria-label={`Edit customer ${customer.name}`} title="Edit customer" aria-haspopup="dialog"
      onClick={() => {
        setError("");
        setOpen(true);
      }}>
      <Pencil className="size-4" aria-hidden="true" />
    </Button>
    {open && <Modal compact title="Edit Customer" dialogRef={dialogRef}
      dismissOnBackdrop={false} onClose={() => setOpen(false)}>
      <form className="space-y-4" onSubmit={(event) => {
        event.preventDefault();
        if (pending) return;
        const data = new FormData(event.currentTarget);
        setError("");
        startTransition(async () => {
          try {
            const message = await updateSewingCustomer(data);
            if (message) setError(message);
            else dialogRef.current?.close();
          } catch {
            setError("Customer belum berhasil diperbarui. Coba lagi.");
          }
        });
      }}>
        <input type="hidden" name="id" value={customer.id} />
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <label className="block text-sm font-semibold">Nama Customer
          <Input className="mt-1" name="name" defaultValue={customer.name} minLength={2} maxLength={100} required />
        </label>
        <label className="block text-sm font-semibold">No. HP
          <Input className="mt-1" name="phone" type="tel" defaultValue={customer.phone ?? ""} maxLength={30} />
        </label>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" disabled={pending} onClick={() => dialogRef.current?.close()}>Batal</Button>
          <Button type="submit" disabled={pending}>{pending ? "Menyimpan…" : "Simpan"}</Button>
        </div>
      </form>
    </Modal>}
  </>;
}
