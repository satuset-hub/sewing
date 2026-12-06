"use client";

import { useRef, useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { deleteRegistration } from "@/app/admin/pendaftaran/actions";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";

export function DeleteRegistration({ id, code }: { id: string; code: string }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  return <>
    <Button type="button" variant="ghost" size="icon" className="text-danger"
      aria-label={`Hapus pendaftaran ${code}`} title="Hapus pendaftaran" aria-haspopup="dialog"
      onClick={() => { setError(""); dialogRef.current?.showModal(); }}>
      <Trash2 className="size-4" aria-hidden="true" />
    </Button>
    <Modal compact title="Hapus Pendaftaran?" dialogRef={dialogRef} dismissOnBackdrop={false}>
      <p className="mb-4 text-sm">Pendaftaran <strong>{code}</strong> akan dihapus permanen jika belum memiliki riwayat konfirmasi, pembayaran, atau kehadiran.</p>
      {error && <p role="alert" className="mb-4 text-sm text-danger">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" disabled={pending} onClick={() => dialogRef.current?.close()}>Batal</Button>
        <Button type="button" variant="danger" disabled={pending} onClick={() => startTransition(async () => {
          try {
            const message = await deleteRegistration(id);
            if (message) setError(message);
            else dialogRef.current?.close();
          } catch {
            setError("Pendaftaran belum berhasil dihapus.");
          }
        })}>{pending ? "Menghapus…" : "Hapus"}</Button>
      </div>
    </Modal>
  </>;
}
