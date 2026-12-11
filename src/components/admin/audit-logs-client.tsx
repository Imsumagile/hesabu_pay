"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, ScrollText, Search } from "lucide-react";
import { AdminShell, type AdminShellAdminInfo } from "./admin-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface AuditLogsPayload {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  filters: {
    admins: Array<{ id: string; email: string; name: string }>;
    actions: string[];
  };
  items: Array<{
    id: string;
    adminId: string | null;
    adminEmail: string | null;
    action: string;
    targetType: string;
    targetId: string | null;
    outcome: string;
    reason: string | null;
    previousStatus: string | null;
    newStatus: string | null;
    createdAt: string;
  }>;
}

export function AuditLogsClient({
  admin,
  initialData,
}: {
  admin: AdminShellAdminInfo;
  initialData: AuditLogsPayload;
}) {
  const [data, setData] = useState<AuditLogsPayload>(initialData);
  const [search, setSearch] = useState("");
  const [action, setAction] = useState("ALL");
  const [adminId, setAdminId] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [loading, setLoading] = useState(false);

  async function fetchPage(targetPage: number) {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(targetPage),
        pageSize: String(data.pageSize),
        action,
        adminId,
      });
      if (search.trim()) qs.set("search", search.trim());
      if (fromDate) qs.set("fromDate", fromDate);
      if (toDate) qs.set("toDate", toDate);

      const res = await fetch(`/api/v1/administrator/audit-logs?${qs.toString()}`);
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
      title="Administrator Audit Logs"
      subtitle="Append-only security and administrative activity history"
    >
      <div className="space-y-4">
        <Card className="border-[#E5E7EB] bg-white shadow-xs">
          <CardContent className="pt-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                fetchPage(1);
              }}
              className="grid gap-3 md:grid-cols-6"
            >
              <div className="relative md:col-span-2">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search email, target ID, or reason..."
                  className="h-10 pl-9"
                />
              </div>

              <select
                value={action}
                onChange={(e) => setAction(e.target.value)}
                aria-label="Filter by action"
                className="h-10 rounded-md border border-[#E5E7EB] bg-white px-3 text-sm"
              >
                <option value="ALL">All Actions</option>
                {data.filters.actions.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>

              <select
                value={adminId}
                onChange={(e) => setAdminId(e.target.value)}
                aria-label="Filter by administrator"
                className="h-10 rounded-md border border-[#E5E7EB] bg-white px-3 text-sm"
              >
                <option value="ALL">All Administrators</option>
                {data.filters.admins.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.email}
                  </option>
                ))}
              </select>

              <Input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="h-10 text-xs"
                aria-label="From date"
              />
              <div className="flex gap-2">
                <Input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="h-10 text-xs"
                  aria-label="To date"
                />
                <Button
                  type="submit"
                  disabled={loading}
                  className="h-10 shrink-0 bg-[#0F766E] text-white hover:bg-[#0D655E]"
                >
                  Filter
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="border-[#E5E7EB] bg-white shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <ScrollText className="h-4 w-4 text-[#0F766E]" />
              Audit Events ({data.total.toLocaleString()})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data.items.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">
                No audit events match the selected filters.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E5E7EB] text-xs uppercase text-slate-500">
                      <th className="py-2.5 pr-4">Timestamp (UTC)</th>
                      <th className="py-2.5 pr-4">Admin</th>
                      <th className="py-2.5 pr-4">Action</th>
                      <th className="py-2.5 pr-4">Target</th>
                      <th className="py-2.5 pr-4">Outcome</th>
                      <th className="py-2.5">Details / Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {data.items.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 pr-4 font-mono text-xs text-slate-500">
                          {row.createdAt.slice(0, 19).replace("T", " ")}
                        </td>
                        <td className="py-2.5 pr-4 text-xs">
                          {row.adminEmail ?? "—"}
                        </td>
                        <td className="py-2.5 pr-4 font-mono text-xs font-semibold">
                          {row.action}
                        </td>
                        <td className="py-2.5 pr-4 font-mono text-xs text-slate-600">
                          {row.targetType}
                          {row.targetId ? `: ${row.targetId}` : ""}
                        </td>
                        <td className="py-2.5 pr-4">
                          <Badge
                            variant={
                              row.outcome === "FAILURE" ? "missed" : "neutral"
                            }
                          >
                            {row.outcome}
                          </Badge>
                        </td>
                        <td className="py-2.5 text-xs text-slate-600">
                          {row.previousStatus && row.newStatus
                            ? `${row.previousStatus} → ${row.newStatus}${row.reason ? ` (${row.reason})` : ""}`
                            : (row.reason ?? "—")}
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
