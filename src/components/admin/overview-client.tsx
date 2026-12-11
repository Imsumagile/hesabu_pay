"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Activity,
  Bell,
  Calendar,
  Car,
  CheckCircle2,
  FileText,
  PauseCircle,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import { AdminShell, type AdminShellAdminInfo } from "./admin-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type {
  OverviewRangePreset,
  PlatformOverviewData,
} from "@/lib/admin/overview-service";

function MiniTrendChart({
  title,
  items,
  barColor,
}: {
  title: string;
  items: Array<{ label: string; value: number }>;
  barColor: string;
}) {
  const maxVal = Math.max(1, ...items.map((i) => i.value));

  return (
    <Card className="border-[#E5E7EB] bg-white shadow-xs">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold text-[#0B0F19]">
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <div className="flex h-32 items-center justify-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-500">
            No activity recorded in this period.
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex h-32 items-end gap-1 rounded-xl bg-slate-50/70 p-3">
              {items.slice(-24).map((item) => {
                const heightPct = Math.max(
                  6,
                  Math.round((item.value / maxVal) * 100)
                );
                return (
                  <div
                    key={item.label}
                    className="group relative flex flex-1 flex-col items-center justify-end h-full"
                    title={`${item.label}: ${item.value}`}
                  >
                    <div
                      className={`w-full max-w-[18px] rounded-t ${barColor} transition-all`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                );
              })}
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono">
              <span>{items[Math.max(0, items.length - 24)]?.label}</span>
              <span>
                Total:{" "}
                {items.reduce((sum, i) => sum + i.value, 0).toLocaleString()}
              </span>
              <span>{items[items.length - 1]?.label}</span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function OverviewClient({
  admin,
  initialData,
}: {
  admin: AdminShellAdminInfo;
  initialData: PlatformOverviewData;
}) {
  const [data, setData] = useState<PlatformOverviewData>(initialData);
  const [preset, setPreset] = useState<OverviewRangePreset>(
    initialData.range.preset
  );
  const [customFrom, setCustomFrom] = useState(initialData.range.fromDate);
  const [customTo, setCustomTo] = useState(initialData.range.toDate);
  const [loading, setLoading] = useState(false);

  async function loadRange(
    nextPreset: OverviewRangePreset,
    from?: string,
    to?: string
  ) {
    setLoading(true);
    setPreset(nextPreset);
    try {
      const qs = new URLSearchParams({ preset: nextPreset });
      if (nextPreset === "custom" && from && to) {
        qs.set("from", from);
        qs.set("to", to);
      }
      const res = await fetch(`/api/v1/administrator/overview?${qs.toString()}`);
      if (res.ok) {
        const json = await res.json();
        if (json.ok && json.data) {
          setData(json.data);
          setCustomFrom(json.data.range.fromDate);
          setCustomTo(json.data.range.toDate);
        }
      }
    } finally {
      setLoading(false);
    }
  }

  const categoryEntries = [
    { key: "BODA", label: "Boda Boda", count: data.fleet.byCategory.BODA, color: "bg-[#0F766E]" },
    { key: "BAJAJI", label: "Bajaji", count: data.fleet.byCategory.BAJAJI, color: "bg-[#10B981]" },
    { key: "DALADALA", label: "Daladala", count: data.fleet.byCategory.DALADALA, color: "bg-slate-800" },
    { key: "OTHER", label: "Other", count: data.fleet.byCategory.OTHER, color: "bg-slate-400" },
  ];

  return (
    <AdminShell
      admin={admin}
      title="Platform Overview"
      subtitle={`Operational telemetry (${data.range.fromDate} to ${data.range.toDate} EAT)`}
      headerActions={
        <div className="flex flex-wrap items-center gap-1.5">
          {(["7d", "30d", "90d", "ytd"] as const).map((p) => (
            <Button
              key={p}
              type="button"
              size="sm"
              variant={preset === p ? "default" : "outline"}
              onClick={() => loadRange(p)}
              disabled={loading}
              className={
                preset === p
                  ? "bg-[#0F766E] text-white hover:bg-[#0D655E]"
                  : "border-[#E5E7EB]"
              }
            >
              {p.toUpperCase()}
            </Button>
          ))}
        </div>
      }
    >
      <div className="space-y-6">
        {/* Custom Date Range Bar */}
        <Card className="border-[#E5E7EB] bg-white shadow-xs">
          <CardContent className="flex flex-wrap items-end justify-between gap-3 py-3.5">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <Calendar className="h-4 w-4 text-[#0F766E]" />
              <span>
                Showing metrics from{" "}
                <strong className="font-mono text-[#0B0F19]">
                  {data.range.fromDate}
                </strong>{" "}
                to{" "}
                <strong className="font-mono text-[#0B0F19]">
                  {data.range.toDate}
                </strong>{" "}
                (Africa/Dar_es_Salaam)
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="h-9 w-36 text-xs"
                aria-label="Custom from date"
              />
              <span className="text-xs text-slate-400">to</span>
              <Input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="h-9 w-36 text-xs"
                aria-label="Custom to date"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={loading}
                onClick={() => loadRange("custom", customFrom, customTo)}
              >
                {loading ? "Updating..." : "Apply"}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Customer Statistics */}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
            Customer Accounts
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="border-[#E5E7EB] bg-white shadow-xs">
              <CardContent className="pt-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">
                    Total Registered Customers
                  </span>
                  <Users className="h-4 w-4 text-[#0F766E]" />
                </div>
                <p className="mt-2 font-mono text-2xl font-bold text-[#0B0F19]">
                  {data.customers.total.toLocaleString()}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {data.customers.withVehicles} with fleet ·{" "}
                  {data.customers.withoutVehicles} without fleet
                </p>
              </CardContent>
            </Card>

            <Card className="border-[#E5E7EB] bg-white shadow-xs">
              <CardContent className="pt-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">
                    Active Accounts
                  </span>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                </div>
                <p className="mt-2 font-mono text-2xl font-bold text-emerald-700">
                  {data.customers.active.toLocaleString()}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Account status enabled (distinct from daily usage)
                </p>
              </CardContent>
            </Card>

            <Card className="border-[#E5E7EB] bg-white shadow-xs">
              <CardContent className="pt-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">
                    Suspended Accounts
                  </span>
                  <PauseCircle className="h-4 w-4 text-amber-600" />
                </div>
                <p className="mt-2 font-mono text-2xl font-bold text-amber-700">
                  {data.customers.suspended.toLocaleString()}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Sessions revoked, ledger preserved
                </p>
              </CardContent>
            </Card>

            <Card className="border-[#E5E7EB] bg-white shadow-xs">
              <CardContent className="pt-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">
                    New Registrations
                  </span>
                  <UserPlus className="h-4 w-4 text-[#0F766E]" />
                </div>
                <p className="mt-2 font-mono text-2xl font-bold text-[#0B0F19]">
                  +{data.customers.newToday.toLocaleString()}{" "}
                  <span className="text-xs font-normal text-slate-500">today</span>
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {data.customers.newThisWeek} this week ·{" "}
                  {data.customers.newThisMonth} this month
                </p>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Fleet Statistics & Category Distribution */}
        <section className="grid gap-4 lg:grid-cols-3">
          <Card className="border-[#E5E7EB] bg-white shadow-xs lg:col-span-2">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-semibold text-[#0B0F19]">
                <Car className="h-4 w-4 text-[#0F766E]" />
                Platform Fleet Overview
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl bg-slate-50 p-3.5">
                <p className="text-xs text-slate-500">Total Vehicles</p>
                <p className="mt-1 font-mono text-2xl font-bold text-[#0B0F19]">
                  {data.fleet.total.toLocaleString()}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Avg {data.fleet.avgPerRegisteredCustomer} / customer
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50/70 p-3.5">
                <p className="text-xs text-emerald-800">Active Vehicles</p>
                <p className="mt-1 font-mono text-2xl font-bold text-emerald-700">
                  {data.fleet.active.toLocaleString()}
                </p>
                <p className="mt-1 text-xs text-emerald-700">
                  Avg {data.fleet.avgPerFleetCustomer} / fleet owner
                </p>
              </div>
              <div className="rounded-xl bg-amber-50/70 p-3.5">
                <p className="text-xs text-amber-800">Maintenance / Inactive</p>
                <p className="mt-1 font-mono text-2xl font-bold text-amber-700">
                  {data.fleet.maintenance.toLocaleString()}{" "}
                  <span className="text-sm font-normal">
                    / {data.fleet.inactive.toLocaleString()}
                  </span>
                </p>
                <p className="mt-1 text-xs text-amber-700">
                  In garage vs. retired
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-[#E5E7EB] bg-white shadow-xs">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold text-[#0B0F19]">
                Vehicle Category Mix
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {categoryEntries.map((cat) => {
                const pct =
                  data.fleet.total > 0
                    ? Math.round((cat.count / data.fleet.total) * 100)
                    : 0;
                return (
                  <div key={cat.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">
                        {cat.label}
                      </span>
                      <span className="font-mono text-slate-600">
                        {cat.count.toLocaleString()} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full ${cat.color}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </section>

        {/* Platform Operational Activity (Counts Only) */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Platform Operational Activity (Counts Only)
            </h2>
            <span className="text-xs text-slate-500">
              Customer collections are never counted as Hesabu Pay revenue
            </span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="border-[#E5E7EB] bg-white shadow-xs">
              <CardContent className="pt-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">
                    Payment Entries Today
                  </span>
                  <TrendingUp className="h-4 w-4 text-[#0F766E]" />
                </div>
                <p className="mt-2 font-mono text-2xl font-bold text-[#0B0F19]">
                  {data.activity.paymentsToday.toLocaleString()}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {data.activity.paymentsThisWeek.toLocaleString()} this week ·{" "}
                  {data.activity.paymentsThisMonth.toLocaleString()} this month
                </p>
              </CardContent>
            </Card>

            <Card className="border-[#E5E7EB] bg-white shadow-xs">
              <CardContent className="pt-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">
                    Obligations Generated
                  </span>
                  <Activity className="h-4 w-4 text-slate-600" />
                </div>
                <p className="mt-2 font-mono text-2xl font-bold text-[#0B0F19]">
                  {data.activity.totalObligations.toLocaleString()}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Scheduled daily/weekly/monthly rows
                </p>
              </CardContent>
            </Card>

            <Card className="border-[#E5E7EB] bg-white shadow-xs">
              <CardContent className="pt-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">
                    Expenses Recorded
                  </span>
                  <FileText className="h-4 w-4 text-slate-600" />
                </div>
                <p className="mt-2 font-mono text-2xl font-bold text-[#0B0F19]">
                  {data.activity.totalExpenses.toLocaleString()}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Fuel, repairs, fines & licenses
                </p>
              </CardContent>
            </Card>

            <Card className="border-[#E5E7EB] bg-white shadow-xs">
              <CardContent className="pt-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">
                    SMS Notifications
                  </span>
                  <Bell className="h-4 w-4 text-[#0F766E]" />
                </div>
                <p className="mt-2 font-mono text-2xl font-bold text-[#0B0F19]">
                  {data.activity.totalNotifications.toLocaleString()}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Total queued, sent & failed
                </p>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* Growth & Activity Charts */}
        <section className="grid gap-4 lg:grid-cols-3">
          <MiniTrendChart
            title="Customer Registration Growth"
            items={data.trends.customerGrowth.map((d) => ({
              label: d.date,
              value: d.count,
            }))}
            barColor="bg-[#0F766E]"
          />
          <MiniTrendChart
            title="Vehicle Registration Growth"
            items={data.trends.vehicleGrowth.map((d) => ({
              label: d.date,
              value: d.count,
            }))}
            barColor="bg-[#10B981]"
          />
          <MiniTrendChart
            title="Platform Activity (Payments + Expenses)"
            items={data.trends.activityTrends.map((d) => ({
              label: d.date,
              value: d.payments + d.expenses,
            }))}
            barColor="bg-[#0B0F19]"
          />
        </section>

        {/* Recent Customer Registrations */}
        <Card className="border-[#E5E7EB] bg-white shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-sm font-semibold text-[#0B0F19]">
              Recent Customer Registrations
            </CardTitle>
            <Link
              href="/administrator/customers"
              className="text-xs font-semibold text-[#0F766E] hover:underline"
            >
              View all customers
            </Link>
          </CardHeader>
          <CardContent>
            {data.recentRegistrations.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                No registered customers yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E5E7EB] text-xs uppercase text-slate-500">
                      <th className="py-2.5 pr-4">Customer</th>
                      <th className="py-2.5 pr-4">Phone (Masked)</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 pr-4">Vehicles</th>
                      <th className="py-2.5">Registered</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {data.recentRegistrations.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 pr-4 font-medium">
                          <Link
                            href={`/administrator/customers/${c.id}`}
                            className="text-[#0F766E] hover:underline"
                          >
                            {c.name}
                          </Link>
                        </td>
                        <td className="py-2.5 pr-4 font-mono text-xs text-slate-600">
                          {c.maskedPhone}
                        </td>
                        <td className="py-2.5 pr-4">
                          <Badge
                            variant={c.status === "ACTIVE" ? "paid" : "missed"}
                          >
                            {c.status}
                          </Badge>
                        </td>
                        <td className="py-2.5 pr-4 font-mono text-xs">
                          {c.vehicleCount}
                        </td>
                        <td className="py-2.5 font-mono text-xs text-slate-500">
                          {c.createdAt.slice(0, 10)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminShell>
  );
}
