"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Car,
  CheckCircle2,
  CreditCard,
  PauseCircle,
  ShieldAlert,
} from "lucide-react";
import { AdminShell, type AdminShellAdminInfo } from "./admin-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { VehicleVisual } from "@/components/fleet/vehicle-visual";

export interface CustomerDetailPayload {
  account: {
    id: string;
    name: string;
    maskedPhone: string;
    language: string;
    status: "ACTIVE" | "SUSPENDED";
    suspendedAt: string | null;
    suspendedReason: string | null;
    lastLoginAt: string | null;
    lastActivityAt: string | null;
    createdAt: string;
  };
  fleetSummary: {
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
  vehicles: Array<{
    id: string;
    plateNumber: string;
    type: string;
    status: string;
    createdAt: string;
  }>;
  usage: {
    paymentEntries: number;
    recordedExpenses: number;
    generatedObligations: number;
    smsNotifications: number;
    lastPaymentAt: string | null;
    lastExpenseAt: string | null;
  };
  subscription: {
    implemented: boolean;
    message: string;
  };
}

export function CustomerDetailClient({
  admin,
  initialDetail,
}: {
  admin: AdminShellAdminInfo;
  initialDetail: CustomerDetailPayload;
}) {
  const router = useRouter();
  const [detail, setDetail] = useState<CustomerDetailPayload>(initialDetail);
  const [modalMode, setModalMode] = useState<"suspend" | "reactivate" | null>(
    null
  );
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  async function handleStatusChange(e: React.FormEvent) {
    e.preventDefault();
    if (!modalMode || !confirmed) return;

    setSubmitting(true);
    setFeedback(null);
    try {
      const endpoint =
        modalMode === "suspend"
          ? `/api/v1/administrator/customers/${detail.account.id}/suspend`
          : `/api/v1/administrator/customers/${detail.account.id}/reactivate`;

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "error",
          message:
            json?.fieldErrors?.reason ??
            json?.code ??
            "Could not update customer status.",
        });
        return;
      }

      const refreshed = await fetch(
        `/api/v1/administrator/customers/${detail.account.id}`
      );
      if (refreshed.ok) {
        const refreshedJson = await refreshed.json();
        if (refreshedJson.ok && refreshedJson.data) {
          setDetail(refreshedJson.data);
        }
      }

      setFeedback({
        type: "success",
        message:
          modalMode === "suspend"
            ? "Customer account suspended. Active customer sessions have been revoked while all financial records remain preserved."
            : "Customer account reactivated and access restored.",
      });
      setModalMode(null);
      setReason("");
      setConfirmed(false);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  const isSuspended = detail.account.status === "SUSPENDED";

  return (
    <AdminShell
      admin={admin}
      title={detail.account.name}
      subtitle={`Customer Reference: ${detail.account.id}`}
      headerActions={
        <Link
          href="/administrator/customers"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] bg-white px-3 py-1.5 text-xs font-medium text-[#0B0F19] hover:bg-slate-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Customers
        </Link>
      }
    >
      <div className="space-y-6">
        {feedback && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-3 text-sm font-medium ${
              feedback.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {feedback.message}
          </div>
        )}

        {/* Account Info & Status Controls */}
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="border-[#E5E7EB] bg-white shadow-xs lg:col-span-2">
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <CardTitle className="text-sm font-semibold">
                Account Information
              </CardTitle>
              <Badge variant={isSuspended ? "missed" : "paid"}>
                {detail.account.status}
              </Badge>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2 text-sm">
              <div>
                <p className="text-xs text-slate-500">Customer Name</p>
                <p className="font-semibold">{detail.account.name}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Registered Phone (Masked)</p>
                <p className="font-mono text-xs">{detail.account.maskedPhone}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Account Reference</p>
                <p className="font-mono text-xs">{detail.account.id}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Preferred Language</p>
                <p className="uppercase font-medium">
                  {detail.account.language}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Registration Date</p>
                <p className="font-mono text-xs">
                  {detail.account.createdAt.slice(0, 19).replace("T", " ")} UTC
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">
                  Last Login / Last Platform Activity
                </p>
                <p className="font-mono text-xs">
                  {detail.account.lastLoginAt
                    ? detail.account.lastLoginAt.slice(0, 10)
                    : "—"}{" "}
                  /{" "}
                  {detail.account.lastActivityAt
                    ? detail.account.lastActivityAt.slice(0, 10)
                    : "—"}
                </p>
              </div>
              {isSuspended && (
                <div className="sm:col-span-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                  <p className="font-semibold">
                    Suspended on {detail.account.suspendedAt?.slice(0, 10)}
                  </p>
                  <p className="mt-1">
                    Reason: {detail.account.suspendedReason ?? "Not recorded"}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-[#E5E7EB] bg-white shadow-xs">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                <ShieldAlert className="h-4 w-4 text-[#0F766E]" />
                Account Controls
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-xs text-slate-600">
                Suspending revokes active customer sessions and blocks logins
                without deleting vehicles, obligations, or payment history.
              </p>

              {!isSuspended ? (
                <Button
                  type="button"
                  variant="destructive"
                  className="w-full"
                  onClick={() => {
                    setModalMode("suspend");
                    setReason("");
                    setConfirmed(false);
                  }}
                >
                  <PauseCircle className="mr-2 h-4 w-4" />
                  Suspend Customer Account
                </Button>
              ) : (
                <Button
                  type="button"
                  className="w-full bg-[#0F766E] text-white hover:bg-[#0D655E]"
                  onClick={() => {
                    setModalMode("reactivate");
                    setReason("");
                    setConfirmed(false);
                  }}
                >
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  Reactivate Customer Account
                </Button>
              )}

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-600">
                <p className="font-semibold text-slate-800">
                  Restricted Operations
                </p>
                <p className="mt-1">
                  Account deletion, ledger edits, impersonation, and password
                  viewing are disabled by policy.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Confirmation Modal / Panel */}
        {modalMode && (
          <Card className="border-amber-300 bg-amber-50/70 shadow-sm">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-bold text-amber-900">
                <AlertTriangle className="h-4 w-4" />
                {modalMode === "suspend"
                  ? "Confirm Customer Account Suspension"
                  : "Confirm Customer Account Reactivation"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleStatusChange} className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="status-reason">
                    Mandatory {modalMode === "suspend" ? "Suspension" : "Reactivation"}{" "}
                    Reason
                  </Label>
                  <Input
                    id="status-reason"
                    required
                    minLength={5}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Provide clear audit reason (min 5 characters)"
                    className="bg-white"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs font-medium text-amber-950">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                    required
                  />
                  I confirm this action will be recorded in the immutable admin
                  audit log.
                </label>
                <div className="flex items-center gap-2">
                  <Button
                    type="submit"
                    disabled={submitting || !confirmed || reason.trim().length < 5}
                    variant={modalMode === "suspend" ? "destructive" : "default"}
                    className={
                      modalMode === "reactivate"
                        ? "bg-[#0F766E] text-white hover:bg-[#0D655E]"
                        : ""
                    }
                  >
                    {submitting
                      ? "Processing..."
                      : modalMode === "suspend"
                        ? "Confirm Suspension"
                        : "Confirm Reactivation"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setModalMode(null)}
                    disabled={submitting}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Fleet Summary & Usage Counts */}
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="border-[#E5E7EB] bg-white shadow-xs">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                <Car className="h-4 w-4 text-[#0F766E]" />
                Fleet Summary
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Total</p>
                <p className="font-mono text-xl font-bold">
                  {detail.fleetSummary.total}
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50 p-3">
                <p className="text-xs text-emerald-700">Active</p>
                <p className="font-mono text-xl font-bold text-emerald-700">
                  {detail.fleetSummary.active}
                </p>
              </div>
              <div className="rounded-xl bg-amber-50 p-3">
                <p className="text-xs text-amber-700">Maintenance</p>
                <p className="font-mono text-xl font-bold text-amber-700">
                  {detail.fleetSummary.maintenance}
                </p>
              </div>
              <div className="rounded-xl bg-slate-100 p-3">
                <p className="text-xs text-slate-600">Inactive</p>
                <p className="font-mono text-xl font-bold text-slate-700">
                  {detail.fleetSummary.inactive}
                </p>
              </div>
              <div className="col-span-2 sm:col-span-4 flex flex-wrap gap-3 pt-1 text-xs text-slate-600 font-mono">
                <span>BODA: {detail.fleetSummary.byCategory.BODA}</span>
                <span>BAJAJI: {detail.fleetSummary.byCategory.BAJAJI}</span>
                <span>DALADALA: {detail.fleetSummary.byCategory.DALADALA}</span>
                <span>OTHER: {detail.fleetSummary.byCategory.OTHER}</span>
              </div>
            </CardContent>
          </Card>

          <Card className="border-[#E5E7EB] bg-white shadow-xs">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold">
                Platform Usage (Aggregated Counts)
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Payment Entries</p>
                <p className="font-mono text-xl font-bold">
                  {detail.usage.paymentEntries.toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Recorded Expenses</p>
                <p className="font-mono text-xl font-bold">
                  {detail.usage.recordedExpenses.toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Generated Obligations</p>
                <p className="font-mono text-xl font-bold">
                  {detail.usage.generatedObligations.toLocaleString()}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-xs text-slate-500">SMS Notifications</p>
                <p className="font-mono text-xl font-bold">
                  {detail.usage.smsNotifications.toLocaleString()}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Registered Vehicles (Read-Only) */}
        <Card className="border-[#E5E7EB] bg-white shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">
              Registered Vehicles (Read-Only)
            </CardTitle>
          </CardHeader>
          <CardContent>
            {detail.vehicles.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                This customer has not registered any vehicles yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E5E7EB] text-xs uppercase text-slate-500">
                      <th className="py-2 pr-4">Vehicle ID</th>
                      <th className="py-2 pr-4">Plate Number</th>
                      <th className="py-2 pr-4">Category</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2">Registered</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {detail.vehicles.map((v) => (
                      <tr key={v.id}>
                        <td className="py-2.5 pr-4 font-mono text-xs text-slate-500">
                          {v.id}
                        </td>
                        <td className="py-2.5 pr-4 font-mono font-semibold">
                          <span className="inline-flex items-center gap-2.5">
                            <VehicleVisual type={v.type} size="xs" decorative />
                            <span>{v.plateNumber}</span>
                          </span>
                        </td>
                        <td className="py-2.5 pr-4 text-xs">{v.type}</td>
                        <td className="py-2.5 pr-4">
                          <Badge variant="neutral">{v.status}</Badge>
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
          </CardContent>
        </Card>

        {/* Subscription Placeholder */}
        <Card className="border-dashed border-slate-300 bg-slate-50/70">
          <CardContent className="flex items-start gap-3 py-5">
            <CreditCard className="mt-0.5 h-5 w-5 text-slate-500" />
            <div>
              <p className="text-sm font-semibold text-[#0B0F19]">
                Subscription Status — Not Yet Implemented
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {detail.subscription.message}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </AdminShell>
  );
}
