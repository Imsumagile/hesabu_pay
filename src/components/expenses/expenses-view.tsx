"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { AlertCircle, Loader2, Plus, Receipt } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { formatDisplayDate, formatTzsAmount } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { VehicleVisual } from "@/components/fleet/vehicle-visual";

interface ExpensesViewProps {
  todayInDar: string;
  fromDate: string;
  toDate: string;
  totalAmount: number;
  selectedVehicleId?: string;
  selectedCategory?: string;
  vehicles: Array<{
    id: string;
    plateNumber: string;
    type: string;
    nickname: string | null;
  }>;
  expenses: Array<{
    id: string;
    vehicleId: string;
    plateNumber: string;
    vehicleType: string;
    category: "FUEL" | "REPAIR" | "FINE" | "INSURANCE_LICENSE" | "OTHER";
    amount: number;
    date: string;
    note: string | null;
  }>;
}

export function ExpensesView({
  todayInDar,
  fromDate,
  toDate,
  totalAmount,
  selectedVehicleId = "",
  selectedCategory = "",
  vehicles,
  expenses,
}: ExpensesViewProps) {
  const t = useTranslations("expenses");
  const tFleet = useTranslations("fleet");
  const router = useRouter();

  const [showAdd, setShowAdd] = useState(false);
  const [filterVehicle, setFilterVehicle] = useState(selectedVehicleId);
  const [filterCat, setFilterCat] = useState(selectedCategory);
  const [filterFrom, setFilterFrom] = useState(fromDate);
  const [filterTo, setFilterTo] = useState(toDate);

  const [newVehicleId, setNewVehicleId] = useState(vehicles[0]?.id ?? "");
  const [newCat, setNewCat] = useState<
    "FUEL" | "REPAIR" | "FINE" | "INSURANCE_LICENSE" | "OTHER"
  >("FUEL");
  const [newAmt, setNewAmt] = useState("");
  const [newDate, setNewDate] = useState(todayInDar);
  const [newNote, setNewNote] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const handleApplyFilter = (e: React.FormEvent) => {
    e.preventDefault();
    const qs = new URLSearchParams();
    if (filterVehicle) qs.set("vehicleId", filterVehicle);
    if (filterCat) qs.set("category", filterCat);
    if (filterFrom) qs.set("from", filterFrom);
    if (filterTo) qs.set("to", filterTo);
    router.push(`/app/expenses?${qs.toString()}`);
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorBanner(null);
    const parsedAmt = Number(newAmt);
    if (!newVehicleId) {
      setErrorBanner(tFleet("errors.VEHICLE_NOT_FOUND"));
      return;
    }
    if (!Number.isInteger(parsedAmt) || parsedAmt < 500) {
      setErrorBanner(tFleet("errors.AMOUNT_TOO_LOW"));
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch("/api/v1/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vehicleId: newVehicleId,
          category: newCat,
          amount: parsedAmt,
          date: newDate,
          note: newNote.trim() || undefined,
        }),
      });
      const data = (await res.json()) as { ok: boolean; code?: string };
      if (!res.ok || !data.ok) {
        setErrorBanner(
          tFleet.has(`errors.${data.code}`)
            ? tFleet(`errors.${data.code}`)
            : tFleet("errors.GENERIC_ERROR")
        );
      } else {
        setShowAdd(false);
        setNewAmt("");
        setNewNote("");
        router.refresh();
      }
    } catch {
      setErrorBanner(tFleet("errors.GENERIC_ERROR"));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#1F2937] bg-[#0B0F19] p-6 text-white sm:flex-row sm:items-center">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#10B981]/30 bg-[#10B981]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#10B981]">
            {t("eyebrow")}
          </span>
          <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            {t("title")}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-300">
            {t("subtitle")}
          </p>
        </div>

        <Button
          type="button"
          size="lg"
          disabled={vehicles.length === 0}
          onClick={() => setShowAdd((p) => !p)}
          className="h-12 shrink-0 px-5"
        >
          <Plus className="h-4 w-4" />
          {t("addBtn")}
        </Button>
      </div>

      {errorBanner && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-sm text-[#991B1B]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorBanner}</span>
        </div>
      )}

      {showAdd && (
        <Card className="border-[#0F766E]/40">
          <CardHeader>
            <CardTitle>{t("addBtn")}</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleAddExpense}
              noValidate
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
            >
              <div className="space-y-1.5">
                <Label htmlFor="fl-exp-veh">{t("vehicleLabel")}</Label>
                <select
                  id="fl-exp-veh"
                  value={newVehicleId}
                  onChange={(e) => setNewVehicleId(e.target.value)}
                  className="flex h-12 w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-base"
                >
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.plateNumber} ({tFleet(`types.${v.type}`)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="fl-exp-cat">
                  {tFleet("detail.expensesTab.categoryLabel")}
                </Label>
                <select
                  id="fl-exp-cat"
                  value={newCat}
                  onChange={(e) =>
                    setNewCat(
                      e.target.value as
                        | "FUEL"
                        | "REPAIR"
                        | "FINE"
                        | "INSURANCE_LICENSE"
                        | "OTHER"
                    )
                  }
                  className="flex h-12 w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-base"
                >
                  <option value="FUEL">{tFleet("expenseCategories.FUEL")}</option>
                  <option value="REPAIR">{tFleet("expenseCategories.REPAIR")}</option>
                  <option value="FINE">{tFleet("expenseCategories.FINE")}</option>
                  <option value="INSURANCE_LICENSE">
                    {tFleet("expenseCategories.INSURANCE_LICENSE")}
                  </option>
                  <option value="OTHER">{tFleet("expenseCategories.OTHER")}</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="fl-exp-amt">
                  {tFleet("detail.expensesTab.amountLabel")}
                </Label>
                <Input
                  id="fl-exp-amt"
                  type="number"
                  min={500}
                  step={500}
                  className="font-financial"
                  value={newAmt}
                  onChange={(e) => setNewAmt(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="fl-exp-date">
                  {tFleet("detail.expensesTab.dateLabel")}
                </Label>
                <Input
                  id="fl-exp-date"
                  type="date"
                  className="font-financial"
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="fl-exp-note">
                  {tFleet("detail.expensesTab.noteLabel")}
                </Label>
                <Input
                  id="fl-exp-note"
                  placeholder={tFleet("detail.expensesTab.notePlaceholder")}
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                />
              </div>

              <div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowAdd(false)}
                  className="h-12"
                >
                  {tFleet("detail.cancelEditBtn")}
                </Button>
                <Button type="submit" disabled={isSaving} className="h-12 px-6">
                  {isSaving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    tFleet("detail.expensesTab.saveBtn")
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Filter Bar */}
      <Card>
        <CardContent className="pt-6">
          <form
            onSubmit={handleApplyFilter}
            className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5"
          >
            <div>
              <Label className="text-xs">{t("vehicleLabel")}</Label>
              <select
                value={filterVehicle}
                onChange={(e) => setFilterVehicle(e.target.value)}
                className="mt-1 flex h-11 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-sm"
              >
                <option value="">{t("allVehiclesOption")}</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.plateNumber}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label className="text-xs">
                {tFleet("detail.expensesTab.categoryLabel")}
              </Label>
              <select
                value={filterCat}
                onChange={(e) => setFilterCat(e.target.value)}
                className="mt-1 flex h-11 w-full rounded-xl border border-[#E5E7EB] bg-white px-3 text-sm"
              >
                <option value="">{t("allCategoriesOption")}</option>
                <option value="FUEL">{tFleet("expenseCategories.FUEL")}</option>
                <option value="REPAIR">{tFleet("expenseCategories.REPAIR")}</option>
                <option value="FINE">{tFleet("expenseCategories.FINE")}</option>
                <option value="INSURANCE_LICENSE">
                  {tFleet("expenseCategories.INSURANCE_LICENSE")}
                </option>
                <option value="OTHER">{tFleet("expenseCategories.OTHER")}</option>
              </select>
            </div>
            <div>
              <Label className="text-xs">{t("fromLabel")}</Label>
              <Input
                type="date"
                className="font-financial mt-1 h-11"
                value={filterFrom}
                onChange={(e) => setFilterFrom(e.target.value)}
              />
            </div>
            <div>
              <Label className="text-xs">{t("toLabel")}</Label>
              <Input
                type="date"
                className="font-financial mt-1 h-11"
                value={filterTo}
                onChange={(e) => setFilterTo(e.target.value)}
              />
            </div>
            <div className="flex items-end">
              <Button type="submit" variant="outline" className="h-11 w-full">
                {t("filterBtn")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Total & Expense Rows */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between border-b border-[#E5E7EB] pb-4">
          <span className="text-sm font-bold text-[#4B5563]">
            {t("totalLabel")}
          </span>
          <span className="font-financial text-xl font-extrabold text-[#0B0F19]">
            TZS {formatTzsAmount(totalAmount)}/=
          </span>
        </CardHeader>
        <CardContent className="pt-4">
          {expenses.length === 0 ? (
            <div className="py-6 text-center text-sm text-[#6B7280]">
              <Receipt className="mx-auto mb-2 h-6 w-6 text-[#9CA3AF]" />
              {t("empty")}
            </div>
          ) : (
            <div className="space-y-2.5">
              {expenses.map((exp) => (
                <div
                  key={exp.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5E7EB] p-3.5 text-sm"
                >
                  <div className="flex items-center gap-3">
                    <VehicleVisual type={exp.vehicleType} size="xs" decorative />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-financial font-extrabold text-[#0B0F19]">
                          {exp.plateNumber}
                        </span>
                        <span className="rounded bg-[#F3F4F6] px-2 py-0.5 text-xs font-semibold text-[#374151]">
                          {tFleet(`expenseCategories.${exp.category}`)}
                        </span>
                      </div>
                      <p className="font-financial mt-0.5 text-xs text-[#6B7280]">
                        {formatDisplayDate(exp.date)}
                        {exp.note ? ` • ${exp.note}` : ""}
                      </p>
                    </div>
                  </div>
                  <span className="font-financial text-base font-extrabold text-[#0B0F19]">
                    TZS {formatTzsAmount(exp.amount)}/=
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
