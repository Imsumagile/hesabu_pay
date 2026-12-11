import { db } from "@/lib/db";
import {
  addCalendarDays,
  getTodayInDar,
  parseDateOnly,
  toDateOnlyString,
} from "@/lib/dates";
import { calculateEffectivePaymentAmount } from "@/domain/ledger/calculate-balance";
import { reconcileOwnerObligationsLight } from "@/lib/ledger/service";

export async function listOwnerExpenses(
  ownerId: string,
  filters?: {
    vehicleId?: string;
    category?: "FUEL" | "REPAIR" | "FINE" | "INSURANCE_LICENSE" | "OTHER";
    fromDate?: string;
    toDate?: string;
  }
) {
  const todayStr = getTodayInDar();
  const defaultFrom = `${todayStr.slice(0, 7)}-01`;
  const fromStr = filters?.fromDate ?? defaultFrom;
  const toStr = filters?.toDate ?? todayStr;

  const [vehicles, expenses] = await Promise.all([
    db.vehicle.findMany({
      where: { ownerId },
      orderBy: { plateNumber: "asc" },
      select: { id: true, plateNumber: true, type: true, nickname: true },
    }),
    db.expense.findMany({
      where: {
        vehicle: { ownerId },
        ...(filters?.vehicleId ? { vehicleId: filters.vehicleId } : {}),
        ...(filters?.category ? { category: filters.category } : {}),
        date: {
          gte: parseDateOnly(fromStr),
          lte: parseDateOnly(toStr),
        },
      },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      include: {
        vehicle: {
          select: { id: true, plateNumber: true, type: true },
        },
      },
    }),
  ]);

  const totalAmount = expenses.reduce((sum, e) => sum + e.amount, 0);

  return {
    todayInDar: todayStr,
    fromDate: fromStr,
    toDate: toStr,
    totalAmount,
    vehicles,
    expenses: expenses.map((e) => ({
      id: e.id,
      vehicleId: e.vehicle.id,
      plateNumber: e.vehicle.plateNumber,
      vehicleType: e.vehicle.type,
      category: e.category,
      amount: e.amount,
      date: toDateOnlyString(e.date),
      note: e.note,
    })),
  };
}

export async function getOwnerFinancialReport(
  ownerId: string,
  range?: { fromDate?: string; toDate?: string },
  now: Date = new Date()
) {
  const todayStr = getTodayInDar(now);
  await reconcileOwnerObligationsLight(ownerId, now);

  const defaultFrom = addCalendarDays(todayStr, -29);
  const fromStr =
    range?.fromDate && range.fromDate <= todayStr ? range.fromDate : defaultFrom;
  const toStr =
    range?.toDate && range.toDate <= todayStr && range.toDate >= fromStr
      ? range.toDate
      : todayStr;

  const fromDateObj = parseDateOnly(fromStr);
  const toDateObj = parseDateOnly(toStr);

  const vehicles = await db.vehicle.findMany({
    where: { ownerId },
    orderBy: { plateNumber: "asc" },
    include: {
      obligations: {
        where: {
          date: { gte: fromDateObj, lte: toDateObj },
        },
        select: { expectedAmount: true },
      },
      payments: {
        where: {
          date: { gte: fromDateObj, lte: toDateObj },
        },
        include: {
          adjustments: { select: { deltaAmount: true } },
        },
      },
      expenses: {
        where: {
          date: { gte: fromDateObj, lte: toDateObj },
        },
        select: { amount: true },
      },
    },
  });

  const rows = vehicles.map((v) => {
    const expectedHesabu = v.obligations.reduce(
      (sum, o) => sum + o.expectedAmount,
      0
    );
    const collectedHesabu = v.payments.reduce(
      (sum, p) => sum + calculateEffectivePaymentAmount(p),
      0
    );
    const totalExpenses = v.expenses.reduce((sum, e) => sum + e.amount, 0);
    const netProfit = collectedHesabu - totalExpenses;
    const collectionRatePct =
      expectedHesabu > 0
        ? Math.round((collectedHesabu / expectedHesabu) * 100)
        : collectedHesabu > 0
          ? 100
          : 0;

    return {
      vehicleId: v.id,
      plateNumber: v.plateNumber,
      type: v.type,
      nickname: v.nickname,
      expectedHesabu,
      collectedHesabu,
      collectionRatePct,
      totalExpenses,
      netProfit,
    };
  });

  const fleetExpected = rows.reduce((s, r) => s + r.expectedHesabu, 0);
  const fleetCollected = rows.reduce((s, r) => s + r.collectedHesabu, 0);
  const fleetExpenses = rows.reduce((s, r) => s + r.totalExpenses, 0);
  const fleetNetProfit = fleetCollected - fleetExpenses;
  const fleetCollectionRatePct =
    fleetExpected > 0
      ? Math.round((fleetCollected / fleetExpected) * 100)
      : fleetCollected > 0
        ? 100
        : 0;

  return {
    todayInDar: todayStr,
    fromDate: fromStr,
    toDate: toStr,
    totals: {
      expectedHesabu: fleetExpected,
      collectedHesabu: fleetCollected,
      collectionRatePct: fleetCollectionRatePct,
      totalExpenses: fleetExpenses,
      netProfit: fleetNetProfit,
    },
    vehicles: rows,
  };
}

export function buildFinancialReportCsv(
  report: Awaited<ReturnType<typeof getOwnerFinancialReport>>
): string {
  const header = [
    "Plate Number",
    "Type",
    "Expected Hesabu (TZS)",
    "Collected Hesabu (TZS)",
    "Collection Rate (%)",
    "Total Expenses (TZS)",
    "Net Profit (TZS)",
  ].join(",");

  const escapeCsv = (val: string | number) => {
    const str = String(val);
    return str.includes(",") || str.includes('"')
      ? `"${str.replace(/"/g, '""')}"`
      : str;
  };

  const lines = report.vehicles.map((r) =>
    [
      escapeCsv(r.plateNumber),
      escapeCsv(r.type),
      r.expectedHesabu,
      r.collectedHesabu,
      r.collectionRatePct,
      r.totalExpenses,
      r.netProfit,
    ].join(",")
  );

  lines.push(
    [
      "TOTAL",
      "ALL",
      report.totals.expectedHesabu,
      report.totals.collectedHesabu,
      report.totals.collectionRatePct,
      report.totals.totalExpenses,
      report.totals.netProfit,
    ].join(",")
  );

  return [header, ...lines].join("\n");
}

export async function updateOwnerSettings(params: {
  ownerId: string;
  name: string;
  language: "sw" | "en";
  smsEnabled: boolean;
}) {
  return db.owner.update({
    where: { id: params.ownerId },
    data: {
      name: params.name.trim(),
      language: params.language,
      smsEnabled: params.smsEnabled,
    },
    select: {
      id: true,
      name: true,
      phone: true,
      language: true,
      smsEnabled: true,
    },
  });
}
