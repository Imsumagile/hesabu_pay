"use client";

import { useState } from "react";
import Link from "next/link";
import { Bell, ChevronLeft, ChevronRight } from "lucide-react";
import { AdminShell, type AdminShellAdminInfo } from "./admin-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface NotificationsPayload {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  summary: {
    total: number;
    pending: number;
    sent: number;
    failed: number;
    retriedCount: number;
    byType: {
      CREW_RECEIPT: number;
      ADJUSTMENT_NOTICE: number;
      OWNER_REMINDER: number;
    };
  };
  dailyActivity: Array<{ date: string; total: number; failed: number }>;
  items: Array<{
    id: string;
    type: string;
    status: string;
    attempts: number;
    maskedRecipient: string;
    customerId: string | null;
    customerName: string;
    sanitizedError: string | null;
    createdAt: string;
    sentAt: string | null;
  }>;
}

export function NotificationsClient({
  admin,
  initialData,
}: {
  admin: AdminShellAdminInfo;
  initialData: NotificationsPayload;
}) {
  const [data, setData] = useState<NotificationsPayload>(initialData);
  const [status, setStatus] = useState("ALL");
  const [type, setType] = useState("ALL");
  const [loading, setLoading] = useState(false);

  async function fetchPage(targetPage: number, nextStatus = status, nextType = type) {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(targetPage),
        pageSize: String(data.pageSize),
        status: nextStatus,
        type: nextType,
      });
      const res = await fetch(`/api/v1/administrator/notifications?${qs.toString()}`);
      if (res.ok) {
        const json = await res.json();
        if (json.ok && json.data) setData(json.data);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <AdminShell
      admin={admin}
      title="SMS & Notification Monitoring"
      subtitle="Delivery status, retry counts, and sanitized provider diagnostics (message content hidden)"
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Card className="border-[#E5E7EB] bg-white shadow-xs">
            <CardContent className="pt-5">
              <p className="text-xs text-slate-500">Total Notifications</p>
              <p className="mt-1 font-mono text-2xl font-bold">
                {data.summary.total.toLocaleString()}
              </p>
            </CardContent>
          </Card>
          <Card className="border-[#E5E7EB] bg-white shadow-xs">
            <CardContent className="pt-5">
              <p className="text-xs text-slate-500">Pending (Queued)</p>
              <p className="mt-1 font-mono text-2xl font-bold text-amber-700">
                {data.summary.pending.toLocaleString()}
              </p>
            </CardContent>
          </Card>
          <Card className="border-[#E5E7EB] bg-white shadow-xs">
            <CardContent className="pt-5">
              <p className="text-xs text-slate-500">Sent</p>
              <p className="mt-1 font-mono text-2xl font-bold text-emerald-700">
                {data.summary.sent.toLocaleString()}
              </p>
            </CardContent>
          </Card>
          <Card className="border-[#E5E7EB] bg-white shadow-xs">
            <CardContent className="pt-5">
              <p className="text-xs text-slate-500">Failed</p>
              <p className="mt-1 font-mono text-2xl font-bold text-red-700">
                {data.summary.failed.toLocaleString()}
              </p>
            </CardContent>
          </Card>
          <Card className="border-[#E5E7EB] bg-white shadow-xs">
            <CardContent className="pt-5">
              <p className="text-xs text-slate-500">Retried (2+ attempts)</p>
              <p className="mt-1 font-mono text-2xl font-bold">
                {data.summary.retriedCount.toLocaleString()}
              </p>
            </CardContent>
          </Card>
        </div>

        <Card className="border-[#E5E7EB] bg-white shadow-xs">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-5 text-xs">
            <div className="flex flex-wrap gap-3 font-mono text-slate-600">
              <span>CREW_RECEIPT: {data.summary.byType.CREW_RECEIPT}</span>
              <span>ADJUSTMENT_NOTICE: {data.summary.byType.ADJUSTMENT_NOTICE}</span>
              <span>OWNER_REMINDER: {data.summary.byType.OWNER_REMINDER}</span>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  fetchPage(1, e.target.value, type);
                }}
                aria-label="Filter notification status"
                className="h-9 rounded-md border border-[#E5E7EB] bg-white px-2.5 text-xs"
              >
                <option value="ALL">All Statuses</option>
                <option value="QUEUED">QUEUED</option>
                <option value="SENT">SENT</option>
                <option value="FAILED">FAILED</option>
              </select>
              <select
                value={type}
                onChange={(e) => {
                  setType(e.target.value);
                  fetchPage(1, status, e.target.value);
                }}
                aria-label="Filter notification type"
                className="h-9 rounded-md border border-[#E5E7EB] bg-white px-2.5 text-xs"
              >
                <option value="ALL">All Categories</option>
                <option value="CREW_RECEIPT">CREW_RECEIPT</option>
                <option value="OWNER_REMINDER">OWNER_REMINDER</option>
                <option value="ADJUSTMENT_NOTICE">ADJUSTMENT_NOTICE</option>
              </select>
            </div>
          </CardContent>
        </Card>

        <Card className="border-[#E5E7EB] bg-white shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <Bell className="h-4 w-4 text-[#0F766E]" />
              Notification Outbox Log
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data.items.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">
                No notifications recorded yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E5E7EB] text-xs uppercase text-slate-500">
                      <th className="py-2.5 pr-4">Reference</th>
                      <th className="py-2.5 pr-4">Customer</th>
                      <th className="py-2.5 pr-4">Recipient</th>
                      <th className="py-2.5 pr-4">Category</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 pr-4">Attempts</th>
                      <th className="py-2.5 pr-4">Created</th>
                      <th className="py-2.5">Sanitized Error</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {data.items.map((n) => (
                      <tr key={n.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 pr-4 font-mono text-xs text-slate-500">
                          {n.id.slice(0, 12)}...
                        </td>
                        <td className="py-2.5 pr-4 text-xs">
                          {n.customerId ? (
                            <Link
                              href={`/administrator/customers/${n.customerId}`}
                              className="font-medium text-[#0F766E] hover:underline"
                            >
                              {n.customerName}
                            </Link>
                          ) : (
                            n.customerName
                          )}
                        </td>
                        <td className="py-2.5 pr-4 font-mono text-xs">
                          {n.maskedRecipient}
                        </td>
                        <td className="py-2.5 pr-4 text-xs">{n.type}</td>
                        <td className="py-2.5 pr-4">
                          <Badge
                            variant={
                              n.status === "FAILED"
                                ? "missed"
                                : n.status === "SENT"
                                  ? "paid"
                                  : "partial"
                            }
                          >
                            {n.status}
                          </Badge>
                        </td>
                        <td className="py-2.5 pr-4 font-mono text-xs">
                          {n.attempts}
                        </td>
                        <td className="py-2.5 pr-4 font-mono text-xs text-slate-500">
                          {n.createdAt.slice(0, 16).replace("T", " ")}
                        </td>
                        <td className="py-2.5 text-xs text-red-600">
                          {n.sanitizedError ?? "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="mt-4 flex items-center justify-between border-t border-[#E5E7EB] pt-3 text-xs text-slate-600">
              <span>
                Page <strong className="font-mono">{data.page}</strong> of{" "}
                <strong className="font-mono">{data.totalPages}</strong>
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={loading || data.page <= 1}
                  onClick={() => fetchPage(data.page - 1)}
                >
                  <ChevronLeft className="mr-1 h-3.5 w-3.5" />
                  Prev
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={loading || data.page >= data.totalPages}
                  onClick={() => fetchPage(data.page + 1)}
                >
                  Next
                  <ChevronRight className="ml-1 h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </AdminShell>
  );
}
