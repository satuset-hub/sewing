import { ArrowDownCircle, ArrowUpCircle, BarChart3, Download, PiggyBank, TrendingUp, WalletCards } from "lucide-react";
import { StatsCard } from "@/components/admin/stats-card";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import { adminFinanceCards, type AdminFinanceSummary } from "@/lib/admin-finance";
import { formatRupiah } from "@/lib/utils";

async function getSewingIncome(supabase: Awaited<ReturnType<typeof createClient>>) {
  const pageSize = 500;
  let total = 0;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase.from("cash_transactions").select("amount")
      .eq("transaction_type", "INCOME").not("sewing_order_id", "is", null)
      .order("id").range(offset, offset + pageSize - 1);
    if (error) return null;
    total += data.reduce((sum, row) => sum + Number(row.amount), 0);
    if (data.length < pageSize) return total;
  }
}

export default async function ReportsPage() {
  await requireAdmin();
  const supabase = await createClient();
  const [bookings, payments, manualTransactions, members, dates, attendance, summaryResult, sewingIncome, completed] = await Promise.all([
    supabase.from("bookings").select("id,status,created_at,theme_id,class_themes(title)"),
    supabase.from("payments").select("id", { count: "exact", head: true }).neq("status", "VERIFIED"),
    supabase.from("cash_transactions").select("id", { count: "exact", head: true }).is("sewing_order_id", null),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "member"),
    supabase.from("class_dates").select("id,capacity,bookings(status)"),
    supabase.from("attendance").select("id", { count: "exact", head: true }).eq("status", "PRESENT"),
    supabase.rpc("admin_dashboard_summary", { p_start: null, p_end: null }),
    getSewingIncome(supabase),
    supabase.from("bookings").select("id", { count: "exact", head: true }).eq("status", "COMPLETED"),
  ]);

  const summary = summaryResult.data as AdminFinanceSummary | null;
  const finance = adminFinanceCards(summary);
  const manualIncome = summary?.period_manual_income != null && sewingIncome != null
    ? Number(summary.period_manual_income) - sewingIncome : null;
  const unverified = payments.count ?? "—";
  const classes = completed.count ?? "—";
  const manualCount = manualTransactions.count ?? "—";
  const capacity = (dates.data || []).reduce((sum, date) => sum + date.capacity, 0);
  const occupied = (dates.data || []).reduce((sum, date) => sum + date.bookings.filter((booking: any) => !["CANCELLED", "EXPIRED"].includes(booking.status)).length, 0);
  const perTheme = new Map<string, number>();
  bookings.data?.forEach((booking: any) => perTheme.set(booking.class_themes?.title || "Tanpa tema", (perTheme.get(booking.class_themes?.title || "Tanpa tema") || 0) + 1));

  return <>
    <div className="flex flex-wrap items-start justify-between gap-4">
      <PageHeader eyebrow="Laporan" title="Ringkasan operasional dan keuangan" description="Rekap seluruh data sejak pencatatan dimulai." />
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="secondary"><a href="/admin/laporan/bookings.csv"><Download className="size-4"/>Booking CSV</a></Button>
        <Button asChild variant="secondary"><a href="/admin/laporan/payments.csv"><Download className="size-4"/>Pembayaran CSV</a></Button>
        <Button asChild variant="secondary"><a href="/admin/laporan/transactions.csv"><Download className="size-4"/>Transaksi CSV</a></Button>
      </div>
    </div>

    <section>
      <h2 className="mb-4 font-serif text-xl font-bold">Keuangan</h2>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatsCard icon={ArrowUpCircle} label="Total pemasukan diterima" value={finance.income} />
        <StatsCard icon={ArrowDownCircle} label="Total pengeluaran" value={finance.expenses} />
        <StatsCard icon={TrendingUp} label="Estimasi Pendapatan" value={finance.estimatedIncome} />
        <StatsCard icon={WalletCards} label="Selisih Kas" value={finance.cashDifference} />
        <StatsCard icon={PiggyBank} label="Saldo kas saat ini" value={finance.balance} />
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <Card><CardContent className="p-5"><p className="text-xs text-muted">Pembayaran kursus terverifikasi</p><p className="mt-2 text-xl font-bold text-success">{finance.courseIncome}</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-xs text-muted">Pemasukan manual</p><p className="mt-2 text-xl font-bold text-success">{manualIncome == null ? "—" : formatRupiah(manualIncome)}</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-xs text-muted">DP dan pelunasan order jahit</p><p className="mt-2 text-xl font-bold text-success">{sewingIncome == null ? "—" : formatRupiah(sewingIncome)}</p></CardContent></Card>
      </div>
    </section>

    <section className="mt-8">
      <h2 className="mb-4 font-serif text-xl font-bold">Operasional</h2>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {[["Total member unik", members.count || 0], ["Kelas terlaksana", classes], ["Pembayaran belum terverifikasi", unverified], ["Tingkat keterisian", capacity ? `${Math.round(occupied / capacity * 100)}%` : "0%"], ["Kehadiran valid", attendance.count || 0], ["Transaksi manual", manualCount]].map(([label, value]) => <Card key={label}><CardContent className="p-5"><BarChart3 className="size-5 text-primary"/><p className="mt-4 text-xs text-muted">{label}</p><p className="mt-1 text-2xl font-bold">{value}</p></CardContent></Card>)}
      </div>
    </section>

    <Card className="mt-6"><CardContent className="p-6"><h2 className="font-serif text-xl font-bold">Pendaftaran per tema</h2><div className="mt-5 space-y-3">{Array.from(perTheme.entries()).map(([theme, count]) => <div key={theme} className="flex justify-between border-b pb-3 text-sm"><span>{theme}</span><b>{count}</b></div>)}</div></CardContent></Card>
  </>;
}
