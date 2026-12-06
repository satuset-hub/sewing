import { formatRupiah } from "@/lib/utils";

export type AdminFinanceSummary = {
  period_course_income: number;
  period_manual_income: number;
  period_expense: number;
  current_balance: number;
  period_estimated_income?: number;
};

export function adminFinanceCards(summary: Partial<AdminFinanceSummary> | null | undefined) {
  const amount = (value: number | null | undefined) => value == null ? "—" : formatRupiah(value);
  const courseIncome = summary?.period_course_income;
  const otherIncome = summary?.period_manual_income;
  const income = courseIncome != null && otherIncome != null ? Number(courseIncome) + Number(otherIncome) : null;
  const expenses = summary?.period_expense;
  return {
    income: amount(income),
    expenses: amount(expenses),
    cashDifference: amount(income != null && expenses != null ? income - Number(expenses) : null),
    estimatedIncome: amount(summary?.period_estimated_income),
    balance: amount(summary?.current_balance),
    courseIncome: amount(courseIncome),
  };
}
