"use client";

import { useRef, useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { deleteSewingOrder } from "@/app/admin/order-jahit/actions";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import type { SewingOrder } from "@/lib/sewing-order";

export function DeleteSewingOrder({ id, customer, status }: {
  id: string;
  customer: string;
  status: SewingOrder["status"];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function confirmDelete() {
    const form = new FormData();
    form.set("id", id);
    form.set("status", status);
    setError("");
    startTransition(async () => {
      try {
        const message = await deleteSewingOrder(form);
        if (message) setError(message);
        else dialog.current?.close();
      } catch {
        setError("Order belum berhasil dihapus. Coba lagi.");
      }
    });
  }

  return <>
    <Button type="button" variant="ghost" size="icon" className="h-11 w-8 text-danger"
      aria-label="Hapus order" title="Hapus order" aria-haspopup="dialog" onClick={() => {
        setError("");
        dialog.current?.showModal();
      }}>
      <Trash2 className="size-4" aria-hidden="true" />
    </Button>
    <Modal compact title="Hapus Order Jahit?" dialogRef={dialog} dismissOnBackdrop={false}>
      <p className="mb-4 text-sm">
        Order <strong>{customer}</strong> berstatus <strong>{status}</strong>.
        {" "}{status === "SELESAI"
          ? "Order akan dihapus dari daftar. DP dan pelunasan tetap tercatat."
          : "Order beserta transaksi yang terhubung, termasuk DP, akan dihapus permanen."}
      </p>
      {error && <p role="alert" className="mb-4 text-sm text-danger">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" autoFocus disabled={pending} onClick={() => dialog.current?.close()}>Batal</Button>
        <Button type="button" variant="danger" disabled={pending} onClick={confirmDelete}>
          {pending ? "Menghapus…" : "Hapus Order"}
        </Button>
      </div>
    </Modal>
  </>;
}
