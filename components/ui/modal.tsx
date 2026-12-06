"use client";

import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { Button } from "./button";
import { cn } from "@/lib/utils";

export function Modal({ title, children, dialogRef, onClose, headerActions, dismissOnBackdrop = true, wide, compact }: {
  title: string;
  children: ReactNode;
  dialogRef: RefObject<HTMLDialogElement | null>;
  onClose?: () => void;
  headerActions?: ReactNode;
  dismissOnBackdrop?: boolean;
  wide?: boolean;
  compact?: boolean;
}) {
  const titleId = useId();
  const startedOnBackdrop = useRef(false);
  return <dialog ref={dialogRef} onClose={onClose} aria-labelledby={titleId}
    onCancel={(event) => { if (!dismissOnBackdrop) event.preventDefault(); }}
    onPointerDown={(event) => { startedOnBackdrop.current = event.target === event.currentTarget; }}
    onClick={(event) => {
      if (dismissOnBackdrop && startedOnBackdrop.current && event.target === event.currentTarget) event.currentTarget.close();
      startedOnBackdrop.current = false;
    }}
    className={cn("fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] overflow-visible rounded-2xl border bg-white text-espresso shadow-2xl backdrop:bg-black/45",
      compact ? "max-w-sm" : wide ? "max-w-6xl" : "max-w-3xl")}>
    <div className={cn("@container max-h-[89dvh] overflow-y-auto rounded-2xl", compact ? "p-4 sm:p-5" : "p-5 sm:p-6")}>
      <div className={cn("flex items-center justify-between gap-2", compact ? "mb-2" : "mb-4")}>
        <h2 id={titleId} className="min-w-0 font-serif text-lg font-bold sm:text-xl">{title}</h2>
        <div className="flex shrink-0 items-center gap-1">
          {headerActions}
          <Button type="button" variant="ghost" size="icon" aria-label="Tutup" onClick={() => dialogRef.current?.close()}>
            <X className="size-5" aria-hidden="true" />
          </Button>
        </div>
      </div>
      {children}
    </div>
  </dialog>;
}

export function ModalButton({ title, label, icon, children, size, headerActions, onOpen, wide }: {
  title: string; label: string; icon?: ReactNode; children: ReactNode; size?: "sm" | "default";
  headerActions?: ReactNode; onOpen?: () => void;
  wide?: boolean;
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
      onOpen?.();
      setOpen(true);
    }}>{icon}{label}</Button>
    {open && <Modal title={title} dialogRef={dialogRef} headerActions={headerActions} dismissOnBackdrop={false} wide={wide} onClose={() => {
      setOpen(false);
      triggerRef.current?.focus();
    }}>{children}</Modal>}
  </>;
}

export function RouteModal({ title, closeHref, children, headerActions, dismissOnBackdrop, wide, compact }: {
  title: string; closeHref: string; children: ReactNode; headerActions?: ReactNode; dismissOnBackdrop?: boolean; wide?: boolean; compact?: boolean;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  return <Modal title={title} dialogRef={dialogRef} headerActions={headerActions} dismissOnBackdrop={dismissOnBackdrop} wide={wide} compact={compact}
    onClose={() => router.replace(closeHref, { scroll: false })}>
    {children}
  </Modal>;
}
