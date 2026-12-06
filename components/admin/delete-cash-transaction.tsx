"use client";

import { Trash2 } from "lucide-react";
import { useFormStatus } from "react-dom";
import { useRef } from "react";
import { deleteCashTransactionAction } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";

function DeleteButton() {
  const { pending } = useFormStatus();
  return <Button type="submit" variant="danger" disabled={pending}>{pending ? "Menghapus…" : "Hapus"}</Button>;
}

export function DeleteCashTransaction({ id, description, period, month }: {
  id: string; description: string; period: string; month: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  return <>
    <Button type="button" variant="ghost" size="icon" aria-label="Hapus transaksi" title="Hapus transaksi"
      className="size-11 text-danger" onClick={() => dialogRef.current?.showModal()}>
      <Trash2 className="size-4" aria-hidden="true" />
    </Button>
    <Modal compact title="Hapus transaksi?" dialogRef={dialogRef}>
      <form action={async (data) => {
        await deleteCashTransactionAction(data);
        dialogRef.current?.close();
      }}>
        <p className="mb-5 text-sm">Transaksi “{description}” akan dihapus secara permanen.</p>
        <input type="hidden" name="transactionId" value={id} />
        <input type="hidden" name="period" value={period} />
        <input type="hidden" name="month" value={month} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" autoFocus onClick={() => dialogRef.current?.close()}>Batal</Button>
          <DeleteButton />
        </div>
      </form>
    </Modal>
  </>;
}
