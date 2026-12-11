"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Search, Users } from "lucide-react";
import { AdminShell, type AdminShellAdminInfo } from "./admin-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { PlatformCustomerListItem } from "@/lib/admin/customers-service";

interface CustomerListPayload {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  items: PlatformCustomerListItem[];
}

export function CustomersClient({
  admin,
  initialData,
}: {
  admin: AdminShellAdminInfo;
  initialData: CustomerListPayload;
}) {
  const [data, setData] = useState<CustomerListPayload>(initialData);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [fleetSize, setFleetSize] = useState("ALL");
  const [sortBy, setSortBy] = useState("newest");
  const [registeredFrom, setRegisteredFrom] = useState("");
  const [registeredTo, setRegisteredTo] = useState("");
  const [loading, setLoading] = useState(false);

  async function fetchPage(targetPage: number) {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(targetPage),
        pageSize: String(data.pageSize),
        status,
        fleetSize,
        sortBy,
      });
      if (search.trim()) qs.set("search", search.trim());
      if (registeredFrom) qs.set("registeredFrom", registeredFrom);
      if (registeredTo) qs.set("registeredTo", registeredTo);

      const res = await fetch(`/api/v1/administrator/customers?${qs.toString()}`);
      if (res.ok) {
        const json = await res.json();
        if (json.ok && json.data) {
          setData(json.data);
        }
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <AdminShell
      admin={admin}
      title="Customer Management"
      subtitle={`${data.total.toLocaleString()} registered vehicle owners`}
    >
      <div className="space-y-4">
        {/* Filter & Search Bar */}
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
                  placeholder="Search name, phone, or ID..."
                  className="h-10 pl-9"
                />
              </div>

              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                aria-label="Filter by account status"
                className="h-10 rounded-md border border-[#E5E7EB] bg-white px-3 text-sm"
              >
                <option value="ALL">All Statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="SUSPENDED">Suspended</option>
              </select>

              <select
                value={fleetSize}
                onChange={(e) => setFleetSize(e.target.value)}
                aria-label="Filter by fleet size"
                className="h-10 rounded-md border border-[#E5E7EB] bg-white px-3 text-sm"
              >
                <option value="ALL">All Fleet Sizes</option>
                <option value="NONE">0 vehicles</option>
                <option value="SINGLE">1 vehicle</option>
                <option value="2_5">2–5 vehicles</option>
                <option value="6_10">6–10 vehicles</option>
                <option value="11_PLUS">11+ vehicles</option>
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sort customers"
                className="h-10 rounded-md border border-[#E5E7EB] bg-white px-3 text-sm"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="vehicles_desc">Most Vehicles</option>
                <option value="vehicles_asc">Fewest Vehicles</option>
              </select>

              <Button
                type="submit"
                disabled={loading}
                className="h-10 bg-[#0F766E] text-white hover:bg-[#0D655E]"
              >
                {loading ? "Filtering..." : "Apply Filters"}
              </Button>

              <div className="flex items-center gap-2 md:col-span-3">
                <span className="text-xs text-slate-500">Registered:</span>
                <Input
                  type="date"
                  value={registeredFrom}
                  onChange={(e) => setRegisteredFrom(e.target.value)}
                  className="h-9 text-xs"
                  aria-label="Registered from date"
                />
                <span className="text-xs text-slate-400">to</span>
                <Input
                  type="date"
                  value={registeredTo}
                  onChange={(e) => setRegisteredTo(e.target.value)}
                  className="h-9 text-xs"
                  aria-label="Registered to date"
                />
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Customer Table */}
        <Card className="border-[#E5E7EB] bg-white shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <Users className="h-4 w-4 text-[#0F766E]" />
              Registered Customers
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data.items.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500">
                No customers match the selected filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E5E7EB] text-xs uppercase text-slate-500">
                      <th className="py-2.5 pr-4">Customer</th>
                      <th className="py-2.5 pr-4">Phone (Masked)</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 pr-4">Vehicles (Active)</th>
                      <th className="py-2.5 pr-4">Last Activity</th>
                      <th className="py-2.5 pr-4">Subscription</th>
                      <th className="py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {data.items.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50/70">
                        <td className="py-3 pr-4">
                          <Link
                            href={`/administrator/customers/${c.id}`}
                            className="font-semibold text-[#0F766E] hover:underline"
                          >
                            {c.name}
                          </Link>
                          <p className="font-mono text-[11px] text-slate-400">
                            {c.id}
                          </p>
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs text-slate-700">
                          {c.maskedPhone}
                        </td>
                        <td className="py-3 pr-4">
                          <Badge
                            variant={c.status === "ACTIVE" ? "paid" : "missed"}
                          >
                            {c.status}
                          </Badge>
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs">
                          {c.vehicleCount}{" "}
                          <span className="text-slate-400">
                            ({c.activeVehicleCount} active)
                          </span>
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs text-slate-500">
                          {c.lastActivityAt
                            ? c.lastActivityAt.slice(0, 10)
                            : "No activity yet"}
                        </td>
                        <td className="py-3 pr-4">
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                            Not Implemented
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <Link
                            href={`/administrator/customers/${c.id}`}
                            className="inline-flex items-center rounded-lg border border-[#E5E7EB] px-2.5 py-1.5 text-xs font-medium text-[#0B0F19] hover:bg-slate-50"
                          >
                            Inspect
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Server-side Pagination */}
            <div className="mt-4 flex items-center justify-between border-t border-[#E5E7EB] pt-3 text-xs text-slate-600">
              <span>
                Page <strong className="font-mono">{data.page}</strong> of{" "}
                <strong className="font-mono">{data.totalPages}</strong> (
                {data.total.toLocaleString()} total)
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
