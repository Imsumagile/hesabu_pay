import { formatDisplayDate, formatTzsAmount } from "@/lib/dates";

export interface CrewPaymentReceiptSmsParams {
  locale: "sw" | "en";
  plateNumber: string;
  date: Date | string;
  paidAmount: number;
  expectedAmount: number;
  totalVehicleArrears: number;
  ownerName: string;
}

export interface CrewAdjustmentSmsParams {
  locale: "sw" | "en";
  plateNumber: string;
  date: Date | string;
  deltaAmount: number;
  reason: string;
  totalVehicleArrears: number;
  ownerName: string;
}

export interface OwnerReminderSmsParams {
  locale: "sw" | "en";
  ownerName: string;
  unloggedCount: number;
  plateNumbers: string[];
}

export function formatCrewPaymentReceiptSms(
  params: CrewPaymentReceiptSmsParams
): string {
  const displayDate = formatDisplayDate(params.date);
  const paidStr = formatTzsAmount(params.paidAmount);
  const expectedStr = formatTzsAmount(params.expectedAmount);
  const arrearsStr = formatTzsAmount(params.totalVehicleArrears);

  if (params.locale === "en") {
    return `HESABU PAY: Hesabu for ${params.plateNumber} (${displayDate}) received: TZS ${paidStr}/= (of ${expectedStr}/=). Remaining arrears: TZS ${arrearsStr}/=. Thank you, ${params.ownerName}.`;
  }

  return `HESABU PAY: Hesabu ya ${params.plateNumber} (${displayDate}) imepokelewa: TZS ${paidStr}/= (Kati ya ${expectedStr}/=). Deni lililobaki: TZS ${arrearsStr}/=. Asante, ${params.ownerName}.`;
}

export function formatCrewAdjustmentSms(
  params: CrewAdjustmentSmsParams
): string {
  const displayDate = formatDisplayDate(params.date);
  const sign = params.deltaAmount >= 0 ? "+" : "-";
  const absDeltaStr = formatTzsAmount(Math.abs(params.deltaAmount));
  const arrearsStr = formatTzsAmount(params.totalVehicleArrears);

  if (params.locale === "en") {
    return `HESABU PAY: Adjustment on ${params.plateNumber} (${displayDate}): ${sign}TZS ${absDeltaStr}/= (${params.reason}). Remaining arrears: TZS ${arrearsStr}/=. - ${params.ownerName}`;
  }

  return `HESABU PAY: Marekebisho ya hesabu kwa ${params.plateNumber} (${displayDate}): ${sign}TZS ${absDeltaStr}/= (${params.reason}). Deni lililobaki: TZS ${arrearsStr}/=. - ${params.ownerName}`;
}

export function formatOwnerReminderSms(params: OwnerReminderSmsParams): string {
  const uniquePlates = Array.from(new Set(params.plateNumbers));
  const shownPlates =
    uniquePlates.length <= 4
      ? uniquePlates.join(", ")
      : `${uniquePlates.slice(0, 4).join(", ")} +${uniquePlates.length - 4}`;

  if (params.locale === "en") {
    return `HESABU PAY: Hello ${params.ownerName}, you have ${params.unloggedCount} unlogged hesabu obligation(s) (${shownPlates}) from yesterday/earlier. Open Hesabu Pay to update your ledger.`;
  }

  return `HESABU PAY: Habari ${params.ownerName}, bado hujarekodi hesabu kwa vyombo ${params.unloggedCount} (${shownPlates}). Ingia Hesabu Pay kukamilisha kumbukumbu za jana/zamani.`;
}
