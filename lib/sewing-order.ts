import { normalizeIndonesianPhone } from "./utils";
import type { SewingSketch } from "./sewing-sketch";

export const sewingStatuses = ["PROSES", "SELESAI", "HOLD"] as const;
export const sewingStatusColors = {
  HOLD: "bg-red-100 text-red-800",
  PROSES: "bg-yellow-100 text-yellow-900",
  SELESAI: "bg-green-100 text-green-800",
};

export type SewingOrder = {
  id: string;
  estimated_date: string;
  description: string;
  amount: number;
  deposit: number;
  status: (typeof sewingStatuses)[number];
  measurements: Record<string, number>;
  sketch: SewingSketch;
  sewing_customers: SewingCustomer | null;
};

export function parseSewingCustomerPhone(value: string): string | null | undefined {
  // Phone numbers copied from contact apps can contain invisible direction marks.
  const cleaned = value.normalize("NFKC").replace(/[\p{Cf}\p{White_Space}]/gu, "");
  if (!cleaned) return null;
  if (!/^\+?[0-9().\p{Pd}]+$/u.test(cleaned)) return undefined;
  const phone = normalizeIndonesianPhone(cleaned);
  return /^62[0-9]{8,13}$/.test(phone) ? phone : undefined;
}

const upperBodyMeasurements = [
  ["lingkar_badan", "Lingkar Badan"],
  ["lingkar_pinggang", "Lingkar Pinggang"],
  ["lingkar_pinggul", "Lingkar Pinggul"],
  ["lingkar_leher", "Lingkar Leher"],
  ["lingkar_bahu", "Lingkar Bahu"],
  ["panjang_lengan", "Panjang Lengan"],
  ["lingkar_kerung_lengan", "Lingkar Kerung Lengan"],
  ["lingkar_lengan", "Lingkar Lengan"],
  ["lingkar_pergelangan", "Lingkar Pergelangan"],
  ["lebar_muka", "Lebar Muka"],
  ["lebar_punggung", "Lebar Punggung"],
  ["panjang_punggung", "Panjang Punggung"],
  ["panjang_baju", "Panjang Baju"],
  ["tinggi_pinggul", "Tinggi Pinggul"],
] as const;

const lowerBodyMeasurements = [
  ["lingkar_pinggang_celana_rok", "Lingkar Pinggang Celana/Rok"],
  ["lingkar_pesak", "Lingkar Pesak"],
  ["lingkar_paha", "Lingkar Paha"],
  ["lingkar_lutut", "Lingkar Lutut"],
  ["lingkar_kaki", "Lingkar Kaki"],
  ["panjang_celana_rok", "Panjang Celana/Rok"],
  ["tinggi_duduk", "Tinggi Duduk"],
] as const;

export const sewingMeasurementGroups = [
  { title: "Ukuran Bagian Atas", fields: upperBodyMeasurements },
  { title: "Ukuran Bagian Bawah", fields: lowerBodyMeasurements },
] as const;

export const sewingMeasurements = [...upperBodyMeasurements, ...lowerBodyMeasurements];

export type SewingCustomer = { id: string; name: string; phone: string | null };
