"use client";

import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { Button } from "./button";

export function Modal({ title, children, dialogRef, onClose }: {
  title: string;
  children: ReactNode;
  dialogRef: RefObject<HTMLDialogElement | null>;
  onClose?: () => void;
}) {
  const titleId = useId();
  const startedOnBackdrop = useRef(false);
  return <dialog ref={dialogRef} onClose={onClose} aria-labelledby={titleId}
    onPointerDown={(event) => { startedOnBackdrop.current = event.target === event.currentTarget; }}
    onClick={(event) => {
      if (startedOnBackdrop.current && event.target === event.currentTarget) event.currentTarget.close();
      startedOnBackdrop.current = false;
    }}
    className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-3xl overflow-visible rounded-2xl border bg-white text-espresso shadow-2xl backdrop:bg-black/45">
    <div className="@container max-h-[89dvh] overflow-y-auto rounded-2xl p-5 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 id={titleId} className="font-serif text-xl font-bold">{title}</h2>
        <Button type="button" variant="ghost" size="icon" aria-label="Tutup" onClick={() => dialogRef.current?.close()}>
          <X className="size-5" aria-hidden="true" />
        </Button>
      </div>
      {children}
    </div>
  </dialog>;
}

export function ModalButton({ title, label, icon, children, size }: {
  title: string; label: string; icon?: ReactNode; children: ReactNode; size?: "sm" | "default";
}) {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && dialog && !dialog.open) dialog.showModal();
  }, [open]);

  return <>
    <Button type="button" size={size} aria-haspopup="dialog" onClick={(event) => {
      triggerRef.current = event.currentTarget;
      setOpen(true);
    }}>{icon}{label}</Button>
    {open && <Modal title={title} dialogRef={dialogRef} onClose={() => {
      setOpen(false);
      triggerRef.current?.focus();
    }}>{children}</Modal>}
  </>;
}

export function RouteModal({ title, closeHref, children }: { title: string; closeHref: string; children: ReactNode }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  return <Modal title={title} dialogRef={dialogRef} onClose={() => router.replace(closeHref, { scroll: false })}>
    {children}
  </Modal>;
}
