"use client";

import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export interface AgreementDraft {
  agreedAmount: string;
  frequency: "DAILY" | "WEEKLY" | "MONTHLY";
  restDays: number[];
  dueDayOfWeek: number;
  dueDayOfMonth: number;
  effectiveFrom: string;
  notes: string;
}

interface AgreementFieldsProps {
  value: AgreementDraft;
  onChange: (next: AgreementDraft) => void;
  fieldErrors?: Record<string, string>;
  idPrefix?: string;
}

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;

export function AgreementFields({
  value,
  onChange,
  fieldErrors = {},
  idPrefix = "ag",
}: AgreementFieldsProps) {
  const t = useTranslations("fleet");

  const toggleRestDay = (day: number) => {
    const exists = value.restDays.includes(day);
    const nextRest = exists
      ? value.restDays.filter((d) => d !== day)
      : [...value.restDays, day].sort((a, b) => a - b);
    onChange({ ...value, restDays: nextRest });
  };

  const amountErr =
    fieldErrors["agreement.agreedAmount"] || fieldErrors["agreedAmount"];
  const restDaysErr =
    fieldErrors["agreement.restDays"] || fieldErrors["restDays"];
  const dueWeekErr =
    fieldErrors["agreement.dueDayOfWeek"] || fieldErrors["dueDayOfWeek"];
  const dueMonthErr =
    fieldErrors["agreement.dueDayOfMonth"] || fieldErrors["dueDayOfMonth"];
  const dateErr =
    fieldErrors["agreement.effectiveFrom"] || fieldErrors["effectiveFrom"];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-amount`}>
            {t("createForm.amountLabel")}
          </Label>
          <Input
            id={`${idPrefix}-amount`}
            type="number"
            inputMode="numeric"
            min={500}
            step={500}
            className="font-financial"
            placeholder={t("createForm.amountPlaceholder")}
            value={value.agreedAmount}
            onChange={(e) =>
              onChange({ ...value, agreedAmount: e.target.value })
            }
          />
          {amountErr && (
            <p className="text-xs font-medium text-[#991B1B]">{amountErr}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-frequency`}>
            {t("createForm.frequencyLabel")}
          </Label>
          <select
            id={`${idPrefix}-frequency`}
            value={value.frequency}
            onChange={(e) =>
              onChange({
                ...value,
                frequency: e.target.value as "DAILY" | "WEEKLY" | "MONTHLY",
              })
            }
            className="flex h-12 w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-base text-[#0B0F19] shadow-sm focus-visible:border-[#0F766E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]/20"
          >
            <option value="DAILY">{t("frequencies.DAILY")}</option>
            <option value="WEEKLY">{t("frequencies.WEEKLY")}</option>
            <option value="MONTHLY">{t("frequencies.MONTHLY")}</option>
          </select>
        </div>
      </div>

      {value.frequency === "DAILY" && (
        <div className="space-y-2">
          <Label>{t("createForm.restDaysLabel")}</Label>
          <div className="grid grid-cols-7 gap-1.5">
            {WEEKDAYS.map((day) => {
              const selected = value.restDays.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  data-testid={`${idPrefix}-rest-day-${day}`}
                  onClick={() => toggleRestDay(day)}
                  aria-pressed={selected}
                  className={cn(
                    "flex h-12 flex-col items-center justify-center rounded-xl border text-xs font-bold transition-colors",
                    selected
                      ? "border-[#0F766E] bg-[#0F766E] text-white"
                      : "border-[#E5E7EB] bg-white text-[#374151] hover:bg-[#FAFAFA]"
                  )}
                >
                  <span>{t(`weekdaysShort.${day}`)}</span>
                </button>
              );
            })}
          </div>
          {restDaysErr && (
            <p className="text-xs font-medium text-[#991B1B]">{restDaysErr}</p>
          )}
        </div>
      )}

      {value.frequency === "WEEKLY" && (
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-due-weekday`}>
            {t("createForm.dueDayOfWeekLabel")}
          </Label>
          <select
            id={`${idPrefix}-due-weekday`}
            value={value.dueDayOfWeek}
            onChange={(e) =>
              onChange({ ...value, dueDayOfWeek: Number(e.target.value) })
            }
            className="flex h-12 w-full rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2.5 text-base text-[#0B0F19] shadow-sm focus-visible:border-[#0F766E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]/20"
          >
            {WEEKDAYS.map((day) => (
              <option key={day} value={day}>
                {t(`weekdays.${day}`)}
              </option>
            ))}
          </select>
          {dueWeekErr && (
            <p className="text-xs font-medium text-[#991B1B]">{dueWeekErr}</p>
          )}
        </div>
      )}

      {value.frequency === "MONTHLY" && (
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-due-monthday`}>
            {t("createForm.dueDayOfMonthLabel")}
          </Label>
          <Input
            id={`${idPrefix}-due-monthday`}
            type="number"
            inputMode="numeric"
            min={1}
            max={31}
            className="font-financial"
            value={value.dueDayOfMonth}
            onChange={(e) =>
              onChange({
                ...value,
                dueDayOfMonth: Math.min(
                  31,
                  Math.max(1, Number(e.target.value) || 1)
                ),
              })
            }
          />
          {dueMonthErr && (
            <p className="text-xs font-medium text-[#991B1B]">{dueMonthErr}</p>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-effective-from`}>
            {t("createForm.effectiveFromLabel")}
          </Label>
          <Input
            id={`${idPrefix}-effective-from`}
            type="date"
            className="font-financial"
            value={value.effectiveFrom}
            onChange={(e) =>
              onChange({ ...value, effectiveFrom: e.target.value })
            }
          />
          {dateErr && (
            <p className="text-xs font-medium text-[#991B1B]">{dateErr}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-notes`}>
            {t("createForm.notesLabel")}
          </Label>
          <Input
            id={`${idPrefix}-notes`}
            placeholder={t("createForm.notesPlaceholder")}
            value={value.notes}
            onChange={(e) => onChange({ ...value, notes: e.target.value })}
          />
        </div>
      </div>
    </div>
  );
}
