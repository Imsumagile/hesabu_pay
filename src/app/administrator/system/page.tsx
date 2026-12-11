import { redirect } from "next/navigation";
import { Activity, CheckCircle2, Clock, Database, XCircle } from "lucide-react";
import { getAuthenticatedAdminFromCookies } from "@/lib/admin/session";
import { getSystemHealthOverview } from "@/lib/admin/system-service";
import { AdminShell } from "@/components/admin/admin-shell";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function AdministratorSystemHealthPage() {
  const admin = await getAuthenticatedAdminFromCookies();
  if (!admin) {
    redirect("/administrator/login");
  }

  const health = await getSystemHealthOverview();

  return (
    <AdminShell
      admin={{
        id: admin.id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
      }}
      title="System Health & Background Jobs"
      subtitle="Lightweight database connectivity check and scheduled job execution history"
    >
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="border-[#E5E7EB] bg-white shadow-xs">
            <CardContent className="pt-5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500">Application</span>
                <Activity className="h-4 w-4 text-[#0F766E]" />
              </div>
              <p className="mt-2 font-mono text-xl font-bold text-emerald-700">
                {health.applicationStatus}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Next.js App Router runtime
              </p>
            </CardContent>
          </Card>

          <Card className="border-[#E5E7EB] bg-white shadow-xs">
            <CardContent className="pt-5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500">
                  Database Connectivity
                </span>
                <Database className="h-4 w-4 text-[#0F766E]" />
              </div>
              <p
                className={`mt-2 font-mono text-xl font-bold ${
                  health.database.connected
                    ? "text-emerald-700"
                    : "text-red-700"
                }`}
              >
                {health.database.connected ? "CONNECTED" : "UNREACHABLE"}
              </p>
              <p className="mt-1 font-mono text-xs text-slate-500">
                {health.database.latencyMs !== null
                  ? `Ping: ${health.database.latencyMs} ms`
                  : "—"}{" "}
                · Checked {health.database.lastCheckedAt.slice(11, 19)} UTC
              </p>
            </CardContent>
          </Card>

          <Card className="border-[#E5E7EB] bg-white shadow-xs">
            <CardContent className="pt-5">
              <span className="text-xs text-slate-500">
                Pending SMS Backlog
              </span>
              <p className="mt-2 font-mono text-2xl font-bold text-amber-700">
                {health.notifications.pendingBacklog.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Notifications in QUEUED state
              </p>
            </CardContent>
          </Card>

          <Card className="border-[#E5E7EB] bg-white shadow-xs">
            <CardContent className="pt-5">
              <span className="text-xs text-slate-500">Failed SMS Count</span>
              <p className="mt-2 font-mono text-2xl font-bold text-red-700">
                {health.notifications.failedCount.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Notifications in FAILED state
              </p>
            </CardContent>
          </Card>
        </div>

        <Card className="border-[#E5E7EB] bg-white shadow-xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">
              Scheduled Background Jobs
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {health.jobs.map((job) => (
              <div
                key={job.jobName}
                className="rounded-xl border border-[#E5E7EB] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    {job.status === "SUCCESS" ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : job.status === "FAILED" ? (
                      <XCircle className="h-4 w-4 text-red-600" />
                    ) : (
                      <Clock className="h-4 w-4 text-slate-400" />
                    )}
                    <span className="font-mono text-sm font-semibold text-[#0B0F19]">
                      {job.jobName}
                    </span>
                  </div>
                  <Badge
                    variant={
                      job.status === "SUCCESS"
                        ? "paid"
                        : job.status === "FAILED"
                          ? "missed"
                          : "neutral"
                    }
                  >
                    {job.status}
                  </Badge>
                </div>

                <div className="mt-3 grid gap-2 text-xs text-slate-600 sm:grid-cols-4">
                  <div>
                    <span className="text-slate-400">Last Execution:</span>{" "}
                    <span className="font-mono">
                      {job.lastExecutedAt
                        ? job.lastExecutedAt.slice(0, 19).replace("T", " ")
                        : "Not yet executed"}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400">Last Success:</span>{" "}
                    <span className="font-mono">
                      {job.lastSuccessAt
                        ? job.lastSuccessAt.slice(0, 19).replace("T", " ")
                        : "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400">Last Failure:</span>{" "}
                    <span className="font-mono">
                      {job.lastFailedAt
                        ? job.lastFailedAt.slice(0, 19).replace("T", " ")
                        : "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400">Duration:</span>{" "}
                    <span className="font-mono">
                      {job.durationMs !== null ? `${job.durationMs} ms` : "—"}
                    </span>
                  </div>
                </div>

                {job.summary && (
                  <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 font-mono text-[11px] text-slate-700">
                    Result: {JSON.stringify(job.summary)}
                  </p>
                )}
                {job.sanitizedError && (
                  <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                    Error: {job.sanitizedError}
                  </p>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </AdminShell>
  );
}
