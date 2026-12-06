import Link from "next/link";
import { Paperclip, Pencil, Plus } from "lucide-react";
import { updateCashTransactionAction } from "@/app/actions";
import { CashTransactionForm } from "@/components/admin/cash-transaction-form";
import { DeleteCashTransaction } from "@/components/admin/delete-cash-transaction";
import { MonthFilter } from "@/components/admin/month-filter";
import { PageHeader } from "@/components/shared/page-header";
import { ModalButton, RouteModal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/shared/submit-button";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateID, formatRupiah } from "@/lib/utils";

type SearchParams = Promise<{ period?: string; month?: string; cashSaved?: string; cashError?: string; edit?: string; tambah?: string; addResult?: string }>;
type CashRow = { id: string; transaction_type: "INCOME" | "EXPENSE"; transaction_date: string; amount: number | string; category: string; description: string; receipt_path: string | null; created_at: string; sewing_order_id: string | null };

function dateKey(date: Date) { return date.toISOString().slice(0, 10); }

function periodRange(today: string, period: string, month: string) {
  if (period === "all") return { start: null, end: null, label: "Semua periode" };
  if (period === "week") {
    const current = new Date(`${today}T00:00:00Z`); const day = current.getUTCDay() || 7;
    const start = new Date(current); start.setUTCDate(current.getUTCDate() - day + 1);
    const end = new Date(start); end.setUTCDate(start.getUTCDate() + 6);
    return { start: dateKey(start), end: dateKey(end), label: "Minggu ini" };
  }
  const [year, monthNumber] = month.split("-").map(Number);
  const end = new Date(Date.UTC(year, monthNumber, 0));
  const label = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, monthNumber - 1, 1)));
  return { start: `${month}-01`, end: dateKey(end), label };
}

export default async function TransactionsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const params = await searchParams;
  const supabase = await createClient();
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
  const period = ["week", "month", "all"].includes(params.period || "") ? String(params.period) : "month";
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(params.month || "") ? String(params.month) : today.slice(0, 7);
  const range = periodRange(today, period, month);

  let paymentsQuery = supabase.from("payments").select("id,amount_received,paid_at,created_at,bookings(booking_code,profiles(full_name),class_themes(title))").eq("status", "VERIFIED").order("paid_at", { ascending: false });
  let cashQuery = supabase.from("cash_transactions").select("id,transaction_type,transaction_date,amount,category,description,receipt_path,created_at,sewing_order_id").order("transaction_date", { ascending: false }).order("created_at", { ascending: false });
  if (range.start && range.end) {
    paymentsQuery = paymentsQuery.gte("paid_at", `${range.start}T00:00:00+07:00`).lte("paid_at", `${range.end}T23:59:59.999+07:00`);
    cashQuery = cashQuery.gte("transaction_date", range.start).lte("transaction_date", range.end);
  }
  const [payments, cash] = await Promise.all([paymentsQuery, cashQuery]);
  const paymentTransactions = (payments.data || []).map((payment: any) => ({
    id: `payment-${payment.id}`, originalId: payment.id,
    date: new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date(payment.paid_at || payment.created_at)),
    createdAt: payment.paid_at || payment.created_at, type: "INCOME" as const, category: "Kursus",
    description: `${payment.bookings?.profiles?.full_name || "Member"} · ${payment.bookings?.class_themes?.title || payment.bookings?.booking_code || "Pembayaran kursus"}`,
    amount: Number(payment.amount_received), source: "Pembayaran otomatis", receipt: false, editable: false,
  }));
  const manualTransactions = ((cash.data || []) as CashRow[]).map((row) => ({
    id: row.id, originalId: row.id, date: row.transaction_date, createdAt: row.created_at,
    type: row.transaction_type, category: row.category, description: row.description, amount: Number(row.amount),
    source: row.sewing_order_id ? "Order Jahit" : row.receipt_path ? "Struk" : "Manual",
    receipt: Boolean(row.receipt_path), editable: !row.sewing_order_id,
  }));
  const transactions = [...paymentTransactions, ...manualTransactions].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  const editing = manualTransactions.find((transaction) => transaction.editable && transaction.id === params.edit);
  const listHref = `/admin/transaksi?period=${period}&month=${month}`;
  const savedMessage = params.cashSaved === "deleted" ? "Transaksi berhasil dihapus."
    : params.cashSaved === "edited" ? "Perubahan transaksi berhasil disimpan." : "Transaksi berhasil disimpan.";

  return <section id="transaksi" className="scroll-mt-6">
    <PageHeader eyebrow="Keuangan" title="Transaksi" description="Catat pemasukan dan pengeluaran, serta periksa pembayaran kursus yang masuk otomatis." />
    {(payments.error || cash.error) && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">Sebagian transaksi belum dapat dimuat.</p>}
    {params.cashSaved && <p role="status" className="mb-5 rounded-xl bg-green-50 p-4 text-sm text-green-700">{savedMessage}</p>}
    {params.cashError && !editing && <RouteModal title="Peringatan" closeHref={listHref}>
      <p role="alert" className="text-sm">{params.cashError}</p>
    </RouteModal>}
    {editing && <RouteModal key={editing.id} title="Edit transaksi" closeHref={listHref}>
        {params.cashError && <p role="alert" className="mb-4 text-sm text-danger">{params.cashError}</p>}
        <form key={editing.id} action={updateCashTransactionAction} className="modal-form-grid">
          <input type="hidden" name="transactionId" value={editing.id} />
          <input type="hidden" name="period" value={period} />
          <input type="hidden" name="month" value={month} />
          <label className="modal-form-wide text-sm font-semibold">
            Tanggal
            <Input className="mt-1" name="transactionDate" type="date" defaultValue={editing.date} required />
          </label>
          <label className="text-sm font-semibold">Jenis
            <select name="transactionType" defaultValue={editing.type} className="mt-1 h-11 w-full rounded-xl border bg-white px-3">
              <option value="INCOME">Uang masuk</option><option value="EXPENSE">Uang keluar</option>
            </select>
          </label>
          <label className="text-sm font-semibold">Nominal<Input className="mt-1" name="amount" type="number" min="0.01" max="9999999999" step="0.01" defaultValue={editing.amount} required /></label>
          <label className="modal-form-wide text-sm font-semibold">Kategori<Input className="mt-1" name="category" minLength={2} maxLength={50} defaultValue={editing.category} required /></label>
          <label className="modal-form-wide text-sm font-semibold">Keterangan<Input className="mt-1" name="description" minLength={2} maxLength={200} defaultValue={editing.description} required /></label>
          <div className="modal-form-wide flex flex-wrap justify-end gap-2">
            <Button asChild variant="secondary"><Link href={listHref}>Batal</Link></Button>
            <SubmitButton>Simpan perubahan</SubmitButton>
          </div>
        </form>
    </RouteModal>}
    {params.tambah === "1" && !editing && !params.cashError && <RouteModal title="Tambah transaksi" closeHref={listHref}>
      <CashTransactionForm today={today} period={period} month={month} />
    </RouteModal>}

    <div className="mt-6 overflow-hidden rounded-3xl border bg-white soft-shadow">
      <div className="flex flex-col gap-3 border-b p-5 lg:flex-row lg:items-end lg:justify-between">
        <div><h2 className="font-serif text-xl font-bold">Daftar transaksi</h2><p className="text-xs text-muted">{range.label} · {transactions.length} transaksi</p></div>
        <div className="flex flex-wrap items-center gap-2">
          {[["week", "Minggu ini"], ["month", "Bulanan"], ["all", "Semua"]].map(([value, label]) => <Link key={value} href={`/admin/transaksi?period=${value}${value === "month" ? `&month=${month}` : ""}#transaksi`} className={`rounded-full border px-4 py-2 text-xs font-semibold ${period === value ? "border-primary bg-primary text-white" : "bg-white hover:bg-cream"}`}>{label}</Link>)}
          {period === "month" && <MonthFilter month={month} />}
          <ModalButton key={params.addResult} size="sm" title="Tambah transaksi" label="Tambah Transaksi" icon={<Plus className="size-4" />}>
            <CashTransactionForm today={today} period={period} month={month} />
          </ModalButton>
        </div>
      </div>
      <div className="overflow-x-auto"><table className="w-full min-w-[780px] text-left text-sm"><thead className="bg-cream text-xs text-muted"><tr>{["Tanggal", "Keterangan", "Kategori", "Sumber", "Masuk", "Keluar", "Bukti", "Aksi"].map((heading) => <th className="p-4" key={heading}>{heading}</th>)}</tr></thead><tbody>
        {transactions.map((transaction) => <tr key={transaction.id} className="border-t">
          <td className="whitespace-nowrap p-4">{formatDateID(transaction.date)}</td>
          <td className="p-4 font-semibold">{transaction.description}</td>
          <td className="p-4">{transaction.category}</td>
          <td className="p-4 text-xs text-muted">{transaction.source}</td>
          <td className="p-4 font-semibold text-success">{transaction.type === "INCOME" ? formatRupiah(transaction.amount) : "—"}</td>
          <td className="p-4 font-semibold text-red-600">{transaction.type === "EXPENSE" ? formatRupiah(transaction.amount) : "—"}</td>
          <td className="p-4">{transaction.receipt ? <a href={`/admin/receipts/${transaction.originalId}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-primary"><Paperclip className="size-4"/>Buka</a> : "—"}</td>
          <td className="px-2 py-1">{transaction.editable && <div className="flex items-center">
            <Button asChild variant="ghost" size="icon" className="size-11 text-primary">
              <Link href={`${listHref}&edit=${transaction.id}`} scroll={false} prefetch={false} aria-label="Edit transaksi" title="Edit transaksi">
                <Pencil className="size-4" aria-hidden="true" />
              </Link>
            </Button>
            <DeleteCashTransaction id={transaction.id} description={transaction.description} period={period} month={month} />
          </div>}</td>
        </tr>)}
        {!transactions.length && <tr><td colSpan={8} className="p-8 text-center text-muted">Belum ada transaksi pada periode ini.</td></tr>}
      </tbody></table></div>
    </div>
  </section>;
}
