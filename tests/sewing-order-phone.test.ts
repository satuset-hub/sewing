import { describe, expect, it } from "vitest";
import { parseSewingCustomerPhone } from "@/lib/sewing-order";

describe("nomor HP customer jahit", () => {
  it.each(["62812039484", "0812039484", "812039484", "\u200e+62\u00a0812\u202f039\u2011484", "０８１２０３９４８４"])(
    "menormalkan %s ke format simpan",
    (value) => expect(parseSewingCustomerPhone(value)).toBe("62812039484"),
  );

  it("membedakan kolom kosong dan nomor yang tidak valid", () => {
    expect(parseSewingCustomerPhone("\u200b ")).toBeNull();
    expect(parseSewingCustomerPhone("08123")).toBeUndefined();
    expect(parseSewingCustomerPhone("Telp: 0812039484")).toBeUndefined();
  });
});
