"use client";

import { Input } from "@/components/ui/input";
import { usePathname, useRouter } from "next/navigation";

export function MonthFilter({ month }: { month: string }) {
  const router = useRouter();
  const pathname = usePathname();
  return <Input
      key={month}
      aria-label="Pilih bulan"
      type="month"
      name="month"
      defaultValue={month}
      className="h-9 w-40"
      onChange={(event) => {
        const value = event.currentTarget.value;
        if (/^\d{4}-(0[1-9]|1[0-2])$/.test(value) && value !== month) {
          router.replace(`${pathname}?period=month&month=${value}`, { scroll: false });
        }
      }}
    />;
}
