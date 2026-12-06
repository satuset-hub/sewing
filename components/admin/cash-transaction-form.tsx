"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Camera, FolderOpen, Plus, Save, Upload } from "lucide-react";
import { saveCashTransactionAction } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ModalButton, RouteModal } from "@/components/ui/modal";
import { extractReceiptFields } from "@/lib/receipt-ocr";

type CashFormProps = { today: string; period: string; month: string };
type TransactionType = "INCOME" | "EXPENSE";

export function CashTransactionModal({ closeHref, ...props }: CashFormProps & { closeHref?: string }) {
  const [transactionType, setTransactionType] = useState<TransactionType>("INCOME");
  const actions = <div role="group" aria-label="Jenis transaksi" className="flex gap-1 sm:gap-2">
    <Button type="button" size="sm" aria-pressed={transactionType === "INCOME"} onClick={() => setTransactionType("INCOME")}
      className={`h-10 px-2.5 sm:px-4 ${transactionType === "INCOME" ? "bg-green-700 text-white hover:bg-green-800" : "border border-green-200 bg-green-50 text-green-800 hover:bg-green-100"}`}>
      Masuk
    </Button>
    <Button type="button" size="sm" aria-pressed={transactionType === "EXPENSE"} onClick={() => setTransactionType("EXPENSE")}
      className={`h-10 px-2.5 sm:px-4 ${transactionType === "EXPENSE" ? "bg-red-700 text-white hover:bg-red-800" : "border border-red-200 bg-red-50 text-red-800 hover:bg-red-100"}`}>
      Keluar
    </Button>
  </div>;
  const form = <CashTransactionForm {...props} transactionType={transactionType} />;
  return closeHref
    ? <RouteModal title="Tambah Transaksi" closeHref={closeHref} headerActions={actions} dismissOnBackdrop={false}>{form}</RouteModal>
    : <ModalButton size="sm" title="Tambah Transaksi" label="Tambah Transaksi"
        icon={<Plus className="size-4" />} headerActions={actions} onOpen={() => setTransactionType("INCOME")}>
        {form}
      </ModalButton>;
}

function CashTransactionForm({ today, period, month, transactionType }: CashFormProps & { transactionType: TransactionType }) {
  const formRef = useRef<HTMLFormElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [scanning, setScanning] = useState(false);
  const [uploadMenuOpen, setUploadMenuOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState("");
  const [scanMessage, setScanMessage] = useState("");
  const [saveError, setSaveError] = useState("");
  const [saving, startSaving] = useTransition();
  const [categories, setCategories] = useState<string[]>([]);
  const [category, setCategory] = useState("");
  const [showCategories, setShowCategories] = useState(false);
  const [categoryStatus, setCategoryStatus] = useState<"loading" | "ready" | "error">("loading");
  const categoryQuery = category.trim().toLocaleLowerCase("id");
  const matchingCategories = categories.filter((value) => value.toLocaleLowerCase("id").includes(categoryQuery)).slice(0, 8);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch("/api/admin/form-options?type=categories", { signal: controller.signal });
        if (!response.ok) throw new Error("Kategori belum dapat dimuat.");
        const values: string[] = await response.json();
        if (controller.signal.aborted) return;
        setCategories(values);
        setCategoryStatus("ready");
      } catch {
        if (!controller.signal.aborted) setCategoryStatus("error");
      }
    })();
    return () => controller.abort();
  }, []);

  async function scanReceipt(file: File) {
    const form = formRef.current;
    if (!form) return;
    setScanning(true);
    setScanMessage("Menyiapkan OCR lokal…");
    let terminateWorker: (() => Promise<unknown>) | null = null;
    try {
      const { createWorker } = await import("tesseract.js");
      const worker = await createWorker("eng", undefined, {
        logger: ({ status, progress }) => {
          if (status === "recognizing text") setScanMessage(`Membaca tulisan… ${Math.round(progress * 100)}%`);
        },
      });
      terminateWorker = () => worker.terminate();
      await worker.setParameters({ preserve_interword_spaces: "1", user_defined_dpi: "300" });
      const { data } = await worker.recognize(file);
      const result = extractReceiptFields(data.text);
      if (result.amount) form.amount.value = String(Math.round(result.amount));
      if (result.transactionDate && /^\d{4}-\d{2}-\d{2}$/.test(result.transactionDate)) form.transactionDate.value = result.transactionDate;
      if (result.description) form.description.value = result.description.slice(0, 200);
      setCategory(result.category);
      setScanMessage(result.amount ? "Hasil OCR sudah diisikan. Periksa kembali sebelum menyimpan." : "Foto terpilih, tetapi baris TOTAL belum dikenali. Lengkapi nominal secara manual.");
    } catch (error) {
      console.error("Local receipt OCR failed", error);
      setScanMessage("Foto tersimpan sebagai pilihan, tetapi OCR gagal. Isi data manual atau coba foto yang lebih terang.");
    } finally {
      if (terminateWorker) await terminateWorker();
      setScanning(false);
    }
  }

  function selectReceipt(file: File | undefined, source: "folder" | "camera") {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setScanMessage("Ukuran foto maksimal 5 MB.");
      if (source === "folder" && folderInputRef.current) folderInputRef.current.value = "";
      if (source === "camera" && cameraInputRef.current) cameraInputRef.current.value = "";
      return;
    }
    if (source === "folder" && cameraInputRef.current) cameraInputRef.current.value = "";
    if (source === "camera" && folderInputRef.current) folderInputRef.current.value = "";
    setUploadMenuOpen(false);
    setSelectedFile(file.name);
    void scanReceipt(file);
  }

  return <form ref={formRef} className="modal-form-grid" onSubmit={(event) => {
    event.preventDefault();
    if (saving || scanning) return;
    const data = new FormData(event.currentTarget);
    setSaveError("");
    startSaving(async () => setSaveError(await saveCashTransactionAction(data)));
  }}>
    <input type="hidden" name="period" value={period} />
    <input type="hidden" name="month" value={month} />
    <input type="hidden" name="transactionType" value={transactionType} />
    {saveError && <p role="alert" className="modal-form-wide text-sm text-danger">{saveError}</p>}
    <div className="modal-form-wide modal-form-grid">
      <div>
        <Label htmlFor="amount">Nominal</Label>
        <Input id="amount" name="amount" type="number" inputMode="numeric" min="1" max="9999999999" step="1" placeholder="Contoh: 150000" required />
      </div>
      <div>
        <Label htmlFor="transactionDate">Tanggal</Label>
        <Input id="transactionDate" name="transactionDate" type="date" defaultValue={today} required />
      </div>
    </div>
    <div className="modal-form-wide" onBlur={(event) => {
      if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setShowCategories(false);
    }} onKeyDown={(event) => {
      if (event.key === "Escape" && showCategories && matchingCategories.length > 0) {
        event.preventDefault();
        setShowCategories(false);
      }
    }}>
      <Label htmlFor="category">Kategori</Label>
      <Input id="category" name="category" autoComplete="off" minLength={2} maxLength={50}
        placeholder="Ketik kategori" value={category} required
        onFocus={() => setShowCategories(true)}
        onChange={(event) => {
          setCategory(event.currentTarget.value);
          setShowCategories(true);
        }} />
      {showCategories && matchingCategories.length > 0 &&
        <ul aria-label="Saran kategori" className="mt-1 max-h-40 overflow-y-auto rounded-xl border bg-white">
          {matchingCategories.map((value) => <li key={value}>
            <button type="button" className="block w-full px-3 py-2 text-left text-sm hover:bg-cream focus-visible:bg-cream"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                setCategory(value);
                setShowCategories(false);
              }}>{value}</button>
          </li>)}
        </ul>}
      {categoryStatus === "error" && <p className="mt-2 text-xs text-muted">Kategori tersimpan belum dapat dimuat. Kamu bisa mengisi kategori baru.</p>}
      {showCategories && categoryStatus !== "error" && !matchingCategories.length && <p role="status" className="mt-2 text-xs text-muted">
        {categoryStatus === "loading" ? "Memuat kategori…" : "Belum ada kategori yang cocok. Kamu bisa mengetik kategori baru."}
      </p>}
    </div>
    <div className="modal-form-wide"><Label htmlFor="description">Keterangan</Label><Input id="description" name="description" minLength={2} maxLength={200} placeholder="Contoh: Beli benang dan resleting" required /></div>

    <div className="modal-form-wide">
      <input ref={folderInputRef} name="receipt" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => selectReceipt(event.target.files?.[0], "folder")} />
      <input ref={cameraInputRef} name="receipt" type="file" accept="image/*" capture="environment" className="sr-only" onChange={(event) => selectReceipt(event.target.files?.[0], "camera")} />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 wrap-anywhere text-xs text-muted">
          {selectedFile && <p className="font-semibold text-espresso">Struk: {selectedFile}</p>}
          <p>{scanMessage || "Foto struk opsional, maksimal 5 MB. OCR berjalan otomatis setelah foto dipilih."}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <div className="relative">
            <Button type="button" variant="secondary" onClick={() => setUploadMenuOpen((open) => !open)} disabled={scanning}><Upload className="size-4"/>{scanning ? "Membaca…" : "Upload"}</Button>
            {uploadMenuOpen && <div className="absolute bottom-full right-0 z-10 mb-2 w-44 rounded-2xl border bg-white p-2 shadow-xl">
              <button type="button" className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold hover:bg-cream" onClick={() => folderInputRef.current?.click()}><FolderOpen className="size-4"/>Dari folder</button>
              <button type="button" className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold hover:bg-cream" onClick={() => cameraInputRef.current?.click()}><Camera className="size-4"/>Kamera</button>
            </div>}
          </div>
          <Button type="submit" disabled={scanning || saving}><Save className="size-4"/>{saving ? "Menyimpan…" : "Simpan"}</Button>
        </div>
      </div>
    </div>
  </form>;
}
