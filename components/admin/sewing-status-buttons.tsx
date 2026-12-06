"use client";

import { useFormStatus } from "react-dom";
import { sewingStatusColors, sewingStatuses, type SewingOrder } from "@/lib/sewing-order";

export function SewingStatusButtons({ status }: { status: SewingOrder["status"] }) {
  const { pending } = useFormStatus();
  return <div role="group" aria-label="Status order" className="flex gap-1.5">
    {sewingStatuses.map((value) => <button key={value} type="submit" name="status" value={value}
      aria-pressed={status === value} disabled={pending || status === value}
      className={`min-h-9 rounded-full border px-1.5 text-[10px] font-bold sm:px-2 ${status === value
        ? `border-transparent ${sewingStatusColors[value]}`
        : "bg-white text-muted hover:bg-cream disabled:opacity-50"}`}>
      {value}
    </button>)}
  </div>;
}
