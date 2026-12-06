"use client";

import { Trash2 } from "lucide-react";
import { useFormStatus } from "react-dom";
import { deleteCashTransactionAction } from "@/app/actions";
import { Button } from "@/components/ui/button";

function DeleteButton() {
  const { pending } = useFormStatus();
  return <Button type="submit" variant="ghost" size="icon" disabled={pending}
    aria-label="Hapus transaksi" title="Hapus transaksi" className="size-11 text-danger">
    <Trash2 className="size-4" aria-hidden="true" />
  </Button>;
}

export function DeleteCashTransaction({ id, description, period, month }: {
  id: string; description: string; period: string; month: string;
}) {
  return <form action={deleteCashTransactionAction} onSubmit={(event) => {
    if (!window.confirm(`Hapus transaksi “${description}” secara permanen?`)) event.preventDefault();
  }}>
    <input type="hidden" name="transactionId" value={id} />
    <input type="hidden" name="period" value={period} />
    <input type="hidden" name="month" value={month} />
    <DeleteButton />
  </form>;
}
