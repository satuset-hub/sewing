import Link from "next/link";
import { ArrowDownCircle, ArrowUpCircle, CalendarCheck2, CalendarClock, ClipboardList, CreditCard, Hourglass, PiggyBank, Plus, Scissors, UsersRound, WalletCards } from "lucide-react";
import { StatsCard } from "@/components/admin/stats-card";
import { MonthFilter } from "@/components/admin/month-filter";
import { CashTransactionModal } from "@/components/admin/cash-transaction-form";
import { SewingOrderForm } from "@/components/admin/sewing-order-form";
import { ModalButton } from "@/components/ui/modal";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { Card, CardContent } from "@/components/ui/card";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { sewingStatusColors, type SewingOrder } from "@/lib/sewing-order";
import { formatDateID } from "@/lib/utils";
import { adminFinanceCards, type AdminFinanceSummary } from "@/lib/admin-finance";

type SearchParams = Promise<{ period?: string; month?: string }>;

function calendarDate(date: Date) { return date.toISOString().slice(0, 10); }

function periodRange(today: string, period: string, month: string) {
  if (period === "all") return { start: null, end: null, label: "Semua periode" };
  if (period === "week") {
    const current = new Date(`${today}T00:00:00Z`);
    const day = current.getUTCDay() || 7;
    const start = new Date(current); start.setUTCDate(current.getUTCDate() - day + 1);
    const end = new Date(start); end.setUTCDate(start.getUTCDate() + 6);
    return { start: calendarDate(start), end: calendarDate(end), label: "Minggu ini" };
  }
  const [year, monthNumber] = month.split("-").map(Number);
  const end = new Date(Date.UTC(year, monthNumber, 0));
  const label = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, monthNumber - 1, 1)));
  return { start: `${month}-01`, end: calendarDate(end), label };
}

type DashboardSummary = AdminFinanceSummary & { members: number; bookings: number; new_bookings: number; awaiting_payment: number; payment_review: number; confirmed: number; today_classes: number };

export default async function AdminDashboard({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const params = await searchParams;
  const supabase = await createClient();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
  const period = params.period === "week" || params.period === "month" ? params.period : "all";
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(params.month || "") ? String(params.month) : today.slice(0, 7);
  const range = periodRange(today, period, month);

  const [summaryResult, recent, upcoming, sewing, customerCount, orderCount] = await Promise.all([
    supabase.rpc("admin_dashboard_summary", { p_start: range.start, p_end: range.end }),
    supabase.from("bookings").select("id,booking_code,status,created_at,profiles(full_name),class_themes(title)").order("created_at", { ascending: false }).limit(6),
    supabase.from("class_dates").select("class_date,start_time,capacity,class_themes(title),bookings(id,status)").gte("class_date", today).order("class_date").limit(5),
    supabase.from("sewing_orders").select("id,estimated_date,description,status,sewing_customers(name)")
      .neq("status", "SELESAI").order("estimated_date").order("created_at").limit(5),
    supabase.from("sewing_customers").select("id", { count: "exact", head: true }),
    supabase.from("sewing_orders").select("id", { count: "exact", head: true }),
  ]);
  const sewingOrders = (sewing.data ?? []) as unknown as (Pick<SewingOrder, "id" | "estimated_date" | "description" | "status"> & {
    sewing_customers: { name: string } | null;
  })[];
  const emptySummary: DashboardSummary = { members: 0, bookings: 0, new_bookings: 0, awaiting_payment: 0, payment_review: 0, confirmed: 0, today_classes: 0, period_course_income: 0, period_manual_income: 0, period_expense: 0, current_balance: 0 };
  const summary = { ...emptySummary, ...((summaryResult.data || {}) as Partial<DashboardSummary>) };
  const finance = adminFinanceCards(summaryResult.data);

  const operationalStats = [
    [UsersRound, "Total Member & Customer", customerCount.count === null || summaryResult.error ? "—" : Number(summary.members) + customerCount.count],
    [Scissors, "Total Order", orderCount.count ?? "—"],
    [ClipboardList, "Total pendaftaran", summary.bookings],
    [Hourglass, "Booking baru", summary.new_bookings], [CreditCard, "Menunggu pembayaran", summary.awaiting_payment],
    [WalletCards, "Menunggu verifikasi", summary.payment_review], [CalendarCheck2, "Terkonfirmasi", summary.confirmed],
    [CalendarClock, "Kelas hari ini", summary.today_classes],
  ] as const;

  const sewingCard = (
    <Card>
      <CardContent className="p-5 sm:p-6">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-serif text-xl font-bold">Order Jahit</h2>
          <Link href="/admin/order-jahit" className="text-sm font-bold text-primary">Lihat semua</Link>
        </div>
        {sewing.error && <p role="alert" className="text-sm text-danger">Order jahit belum dapat dimuat.</p>}
        {!sewing.error && !sewingOrders.length && <p className="text-sm text-muted">Belum ada order aktif.</p>}
        <ul className="divide-y">
          {sewingOrders.map((order) => <li key={order.id}>
            <Link href={`/admin/order-jahit?detail=${order.id}`} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold">{order.sewing_customers?.name ?? "Customer"}</p>
                <p className="truncate text-sm text-muted">{order.description}</p>
              </div>
              <div className="shrink-0 text-right">
                <span className={`rounded-full px-2 py-1 text-xs font-bold ${sewingStatusColors[order.status]}`}>{order.status}</span>
                <p className={`mt-1 text-xs ${order.estimated_date < today ? "text-danger" : "text-muted"}`}>{formatDateID(order.estimated_date)}</p>
              </div>
            </Link>
          </li>)}
        </ul>
      </CardContent>
    </Card>
  );

  return <>
    <PageHeader eyebrow="Dashboard admin" title="Ringkasan operasional" description="Data langsung dari Supabase, diperbarui setiap halaman dimuat." />
    <section id="keuangan" className="mb-10 scroll-mt-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <CashTransactionModal today={today} period={period} month={month} />
          <ModalButton wide size="sm" title="Tambah Order Jahit" label="Tambah Order" icon={<Plus className="size-4" />}>
            <SewingOrderForm />
          </ModalButton>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {[["week", "Minggu ini"], ["month", "Bulanan"], ["all", "Semua"]].map(([value, label]) => <Link key={value} href={`/admin?period=${value}${value === "month" ? `&month=${month}` : ""}#keuangan`} className={`rounded-full border px-4 py-2 text-xs font-semibold ${period === value ? "border-primary bg-primary text-white" : "bg-white hover:bg-cream"}`}>{label}</Link>)}
          {period === "month" && <MonthFilter month={month} />}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatsCard icon={ArrowUpCircle} label={`Pemasukan · ${range.label}`} value={finance.income} />
        <StatsCard icon={ArrowDownCircle} label={`Pengeluaran · ${range.label}`} value={finance.expenses} />
        <StatsCard icon={WalletCards} label={`Estimasi Pendapatan · ${range.label}`} value={finance.estimatedIncome} />
        <StatsCard icon={PiggyBank} label="Saldo kas saat ini" value={finance.balance} />
      </div>
    </section>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{operationalStats.map(([Icon, label, value]) => <StatsCard key={label} icon={Icon} label={label} value={value}/>)}</div>
    <div className="mt-8 grid gap-6 xl:grid-cols-3">
      <Card><CardContent className="p-6"><div className="mb-5 flex justify-between"><h2 className="font-serif text-xl font-bold">Pendaftaran terbaru</h2><Link href="/admin/pendaftaran" className="text-sm font-bold text-primary">Lihat semua</Link></div><div className="space-y-4">{recent.data?.map((booking: any) => <Link key={booking.id} href={`/admin/pendaftaran/${booking.id}`} className="flex items-center justify-between gap-3 border-b pb-3 last:border-0"><div><p className="text-sm font-bold">{booking.profiles?.full_name}</p><p className="text-xs text-muted">{booking.booking_code} · {booking.class_themes?.title}</p></div><StatusBadge status={booking.status}/></Link>) || <p className="text-sm text-muted">Belum ada data.</p>}</div></CardContent></Card>
      <Card><CardContent className="p-6"><h2 className="mb-5 font-serif text-xl font-bold">Jadwal berikutnya</h2><div className="space-y-4">{upcoming.data?.map((date: any) => <div key={date.class_date} className="flex items-center justify-between gap-4 border-b pb-3 last:border-0"><div><p className="text-sm font-bold">{formatDateID(date.class_date)}</p><p className="text-xs text-muted">{date.start_time.slice(0, 5)} · {date.class_themes?.title || "Tema belum ditentukan"}</p></div><span className="text-xs font-semibold">{date.bookings?.filter((booking: any) => !["CANCELLED", "EXPIRED"].includes(booking.status)).length || 0}/{date.capacity}</span></div>) || <p className="text-sm text-muted">Belum ada jadwal.</p>}</div></CardContent></Card>
      {sewingCard}
    </div>
  </>;
}
