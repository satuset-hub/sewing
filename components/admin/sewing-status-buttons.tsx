"use client";

import { useFormStatus } from "react-dom";
import { sewingStatusColors, sewingStatuses, type SewingOrder } from "@/lib/sewing-order";

export function SewingStatusButtons({ status }: { status: SewingOrder["status"] }) {
  const { pending } = useFormStatus();
  return <div role="group" aria-label="Status order" className="flex flex-wrap justify-end gap-1">
    {sewingStatuses.map((value) => <button key={value} type="submit" name="status" value={value}
      aria-pressed={status === value} disabled={pending || status === value}
      className={`min-h-9 rounded-full border px-2.5 text-xs font-bold ${status === value
        ? `border-transparent ${sewingStatusColors[value]}`
        : "bg-white text-muted hover:bg-cream disabled:opacity-50"}`}>
      {value}
    </button>)}
  </div>;
}
