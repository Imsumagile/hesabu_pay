"use client";

import { useState } from "react";
import Link from "next/link";
import { BarChart3, Users } from "lucide-react";
import { AdminShell, type AdminShellAdminInfo } from "./admin-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface AnalyticsPayload {
  periodDays: number;
  fromDate: string;
  toDate: string;
  metricDefinition: string;
  engagement: {
    totalCustomers: number;
    withFleet: number;
    withoutFleet: number;
    engagedInPeriod: number;
    dormantInPeriod: number;
  };
  activityInPeriod: {
    payments: number;
    expenses: number;
    smsNotifications: number;
  };
  fleetSizeDistribution: Array<{ bucket: string; count: number }>;
  registrationTrends: Array<{ date: string; count: number }>;
  vehicleTrends: Array<{ date: string; count: number }>;
  recentlyActiveCustomers: Array<{
    id: string;
    name: string;
    maskedPhone: string;
    vehicleCount: number;
    lastActivityAt: string | null;
  }>;
  dormantCustomers: Array<{
    id: string;
    name: string;
    maskedPhone: string;
    vehicleCount: number;
    createdAt: string;
    lastActivityAt: string | null;
  }>;
}

export function AnalyticsClient({
  admin,
  initialData,
}: {
  admin: AdminShellAdminInfo;
  initialData: AnalyticsPayload;
}) {
  const [data, setData] = useState<AnalyticsPayload>(initialData);
  const [loading, setLoading] = useState(false);

  async function loadPeriod(days: number) {
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/administrator/analytics?days=${days}`);
      if (res.ok) {
        const json = await res.json();
        if (json.ok && json.data) setData(json.data);
      }
    } finally {
      setLoading(false);
    }
  }

  const maxBucket = Math.max(
    1,
    ...data.fleetSizeDistribution.map((b) => b.count)
  );

  return (
    <AdminShell
      admin={admin}
      title="Platform Usage Analytics"
      subtitle={`Adoption & engagement (${data.fromDate} to ${data.toDate})`}
      headerActions={
        <div className="flex items-center gap-1.5">
          {[7, 30, 90, 365].map((d) => (
            <Button
              key={d}
              type="button"
              size="sm"
              variant={data.periodDays === d ? "default" : "outline"}
              disabled={loading}
              onClick={() => loadPeriod(d)}
              className={
                data.periodDays === d
                  ? "bg-[#0F766E] text-white hover:bg-[#0D655E]"
                  : ""
              }
            >
              {d === 365 ? "1Y" : `${d}D`}
            </Button>
          ))}
        </div>
      }
    >
      <div className="space-y-6">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-900">
          <strong>Metric Definition:</strong> {data.metricDefinition}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="border-[#E5E7EB] bg-white shadow-xs">
            <CardContent className="pt-5">
              <p className="text-xs text-slate-500">Customers With Fleet</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#0F766E]">
                {data.engagement.withFleet.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {data.engagement.withoutFleet.toLocaleString()} without vehicles
              </p>
            </CardContent>
          </Card>

          <Card className="border-[#E5E7EB] bg-white shadow-xs">
            <CardContent className="pt-5">
              <p className="text-xs text-slate-500">
                Engaged ({data.periodDays}d)
              </p>
              <p className="mt-1 font-mono text-2xl font-bold text-emerald-700">
                {data.engagement.engagedInPeriod.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {data.engagement.dormantInPeriod.toLocaleString()} with no recent
                activity
              </p>
            </CardContent>
          </Card>

          <Card className="border-[#E5E7EB] bg-white shadow-xs">
            <CardContent className="pt-5">
              <p className="text-xs text-slate-500">
                Payments / Expenses ({data.periodDays}d)
              </p>
              <p className="mt-1 font-mono text-2xl font-bold">
                {data.activityInPeriod.payments.toLocaleString()}{" "}
                <span className="text-sm font-normal text-slate-500">
                  / {data.activityInPeriod.expenses.toLocaleString()}
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Transaction counts recorded
              </p>
            </CardContent>
          </Card>

          <Card className="border-[#E5E7EB] bg-white shadow-xs">
            <CardContent className="pt-5">
              <p className="text-xs text-slate-500">
                SMS Usage ({data.periodDays}d)
              </p>
              <p className="mt-1 font-mono text-2xl font-bold">
                {data.activityInPeriod.smsNotifications.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Notifications queued/sent
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Fleet Size Distribution */}
        <Card className="border-[#E5E7EB] bg-white shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <BarChart3 className="h-4 w-4 text-[#0F766E]" />
              Fleet Size Distribution
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {data.fleetSizeDistribution.map((b) => {
              const pct = Math.round((b.count / maxBucket) * 100);
              return (
                <div key={b.bucket} className="grid grid-cols-12 items-center gap-3 text-xs">
                  <span className="col-span-3 font-medium text-slate-700 sm:col-span-2">
                    {b.bucket}
                  </span>
                  <div className="col-span-7 h-3 overflow-hidden rounded-full bg-slate-100 sm:col-span-8">
                    <div
                      className="h-full rounded-full bg-[#0F766E]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="col-span-2 text-right font-mono font-semibold text-slate-700">
                    {b.count.toLocaleString()}
                  </span>
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* Recently Active vs Dormant Customers */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="border-[#E5E7EB] bg-white shadow-xs">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                <Users className="h-4 w-4 text-emerald-600" />
                Recently Active Customers
              </CardTitle>
            </CardHeader>
            <CardContent>
              {data.recentlyActiveCustomers.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  No recorded activity in this period.
                </p>
              ) : (
                <div className="divide-y divide-[#E5E7EB] text-xs">
                  {data.recentlyActiveCustomers.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between py-2.5"
                    >
                      <div>
                        <Link
                          href={`/administrator/customers/${c.id}`}
                          className="font-semibold text-[#0F766E] hover:underline"
                        >
                          {c.name}
                        </Link>
                        <p className="font-mono text-slate-400">
                          {c.maskedPhone} · {c.vehicleCount} vehicles
                        </p>
                      </div>
                      <span className="font-mono text-slate-500">
                        {c.lastActivityAt?.slice(0, 10) ?? "—"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-[#E5E7EB] bg-white shadow-xs">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold">
                Customers With No Recent Activity
              </CardTitle>
            </CardHeader>
            <CardContent>
              {data.dormantCustomers.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  All customers have recent recorded activity.
                </p>
              ) : (
                <div className="divide-y divide-[#E5E7EB] text-xs">
                  {data.dormantCustomers.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between py-2.5"
                    >
                      <div>
                        <Link
                          href={`/administrator/customers/${c.id}`}
                          className="font-semibold text-[#0F766E] hover:underline"
                        >
                          {c.name}
                        </Link>
                        <p className="font-mono text-slate-400">
                          {c.maskedPhone} · {c.vehicleCount} vehicles
                        </p>
                      </div>
                      <span className="font-mono text-slate-500">
                        Joined {c.createdAt.slice(0, 10)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </AdminShell>
  );
}
