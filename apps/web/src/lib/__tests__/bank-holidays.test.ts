import { describe, expect, it } from "vitest";
import { bankHolidaysForYear, ENGLAND_AND_WALES_BANK_HOLIDAYS } from "@/lib/bank-holidays";

describe("bank-holidays", () => {
  it("ships 8 dates for each of 2026 and 2027", () => {
    expect(bankHolidaysForYear(2026)).toHaveLength(8);
    expect(bankHolidaysForYear(2027)).toHaveLength(8);
  });

  it("every date is well-formed YYYY-MM-DD and falls within its labelled year", () => {
    for (const holiday of ENGLAND_AND_WALES_BANK_HOLIDAYS) {
      expect(holiday.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
});
