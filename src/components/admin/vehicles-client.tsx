"use client";

import { useState } from "react";
import Link from "next/link";
import { Car, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { AdminShell, type AdminShellAdminInfo } from "./admin-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { VehicleVisual } from "@/components/fleet/vehicle-visual";

interface VehicleOverviewPayload {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  stats: {
    total: number;
    active: number;
    maintenance: number;
    inactive: number;
    byCategory: {
      BODA: number;
      BAJAJI: number;
      DALADALA: number;
      OTHER: number;
    };
  };
  items: Array<{
    id: string;
    plateNumber: string;
    type: string;
    status: string;
    createdAt: string;
    owner: {
      id: string;
      name: string;
      status: string;
    };
  }>;
}

export function VehiclesClient({
  admin,
  initialData,
}: {
  admin: AdminShellAdminInfo;
  initialData: VehicleOverviewPayload;
}) {
  const [data, setData] = useState<VehicleOverviewPayload>(initialData);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [loading, setLoading] = useState(false);

  async function fetchPage(targetPage: number) {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(targetPage),
        pageSize: String(data.pageSize),
        category,
        status,
      });
      if (search.trim()) qs.set("search", search.trim());

      const res = await fetch(`/api/v1/administrator/vehicles?${qs.toString()}`);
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
      title="Platform Vehicles (Read-Only)"
      subtitle="Monitor fleet registrations and operational statuses across all owners"
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-4">
          <Card className="border-[#E5E7EB] bg-white shadow-xs">
            <CardContent className="pt-5">
              <p className="text-xs text-slate-500">Total Vehicles</p>
              <p className="mt-1 font-mono text-2xl font-bold">
                {data.stats.total.toLocaleString()}
              </p>
            </CardContent>
          </Card>
          <Card className="border-[#E5E7EB] bg-white shadow-xs">
            <CardContent className="pt-5">
              <p className="text-xs text-slate-500">Active</p>
              <p className="mt-1 font-mono text-2xl font-bold text-emerald-700">
                {data.stats.active.toLocaleString()}
              </p>
            </CardContent>
          </Card>
          <Card className="border-[#E5E7EB] bg-white shadow-xs">
            <CardContent className="pt-5">
              <p className="text-xs text-slate-500">Maintenance</p>
              <p className="mt-1 font-mono text-2xl font-bold text-amber-700">
                {data.stats.maintenance.toLocaleString()}
              </p>
            </CardContent>
          </Card>
          <Card className="border-[#E5E7EB] bg-white shadow-xs">
            <CardContent className="pt-5">
              <p className="text-xs text-slate-500">Inactive</p>
              <p className="mt-1 font-mono text-2xl font-bold text-slate-700">
                {data.stats.inactive.toLocaleString()}
              </p>
            </CardContent>
          </Card>
        </div>

        <Card className="border-[#E5E7EB] bg-white shadow-xs">
          <CardContent className="pt-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                fetchPage(1);
              }}
              className="grid gap-3 md:grid-cols-5"
            >
              <div className="relative md:col-span-2">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search plate, vehicle ID, or customer..."
                  className="h-10 pl-9"
                />
              </div>

              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                aria-label="Filter by vehicle category"
                className="h-10 rounded-md border border-[#E5E7EB] bg-white px-3 text-sm"
              >
                <option value="ALL">All Categories</option>
                <option value="BODA">BODA</option>
                <option value="BAJAJI">BAJAJI</option>
                <option value="DALADALA">DALADALA</option>
                <option value="OTHER">OTHER</option>
              </select>

              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                aria-label="Filter by vehicle status"
                className="h-10 rounded-md border border-[#E5E7EB] bg-white px-3 text-sm"
              >
                <option value="ALL">All Statuses</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="MAINTENANCE">MAINTENANCE</option>
                <option value="INACTIVE">INACTIVE</option>
              </select>

              <Button
                type="submit"
                disabled={loading}
                className="h-10 bg-[#0F766E] text-white hover:bg-[#0D655E]"
              >
                {loading ? "Filtering..." : "Apply Filters"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="border-[#E5E7EB] bg-white shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <Car className="h-4 w-4 text-[#0F766E]" />
              Registered Fleet ({data.total.toLocaleString()})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data.items.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">
                No vehicles match the selected filters.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E5E7EB] text-xs uppercase text-slate-500">
                      <th className="py-2.5 pr-4">Plate / Reference</th>
                      <th className="py-2.5 pr-4">Category</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 pr-4">Customer</th>
                      <th className="py-2.5">Registered</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {data.items.map((v) => (
                      <tr key={v.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 pr-4">
                          <div className="flex items-center gap-2.5">
                            <VehicleVisual type={v.type} size="xs" decorative />
                            <div>
                              <p className="font-mono font-semibold text-[#0B0F19]">
                                {v.plateNumber}
                              </p>
                              <p className="font-mono text-[11px] text-slate-400">
                                {v.id}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 pr-4 text-xs font-medium">
                          {v.type}
                        </td>
                        <td className="py-2.5 pr-4">
                          <Badge variant="neutral">{v.status}</Badge>
                        </td>
                        <td className="py-2.5 pr-4">
                          <Link
                            href={`/administrator/customers/${v.owner.id}`}
                            className="font-medium text-[#0F766E] hover:underline"
                          >
                            {v.owner.name}
                          </Link>
                        </td>
                        <td className="py-2.5 font-mono text-xs text-slate-500">
                          {v.createdAt.slice(0, 10)}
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
