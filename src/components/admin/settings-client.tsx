"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, KeyRound, LogOut, ShieldCheck } from "lucide-react";
import { AdminShell, type AdminShellAdminInfo } from "./admin-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function SettingsClient({
  admin,
  sessionInfo,
}: {
  admin: AdminShellAdminInfo;
  sessionInfo: {
    mfaEnabled: boolean;
    lastLoginAt: string | null;
    expiresAt: number;
    sessionVersion: number;
  };
}) {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/administrator/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmNewPassword,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({
          type: "error",
          message:
            json?.fieldErrors?.confirmNewPassword ??
            json?.fieldErrors?.newPassword ??
            json?.message ??
            "Could not update password.",
        });
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      setFeedback({
        type: "success",
        message:
          "Password updated successfully. All previous administrator sessions have been revoked.",
      });
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/v1/administrator/auth/logout", { method: "POST" });
    router.replace("/administrator/login");
    router.refresh();
  }

  return (
    <AdminShell
      admin={admin}
      title="Administrator Settings"
      subtitle="Manage your administrator credentials and active session"
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-[#E5E7EB] bg-white shadow-xs">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <ShieldCheck className="h-4 w-4 text-[#0F766E]" />
              Administrator Profile & Session
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="text-xs text-slate-500">Full Name</p>
                <p className="font-semibold">{admin.name}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Email Identifier</p>
                <p className="font-mono text-xs">{admin.email}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Assigned Role</p>
                <Badge className="mt-0.5 bg-emerald-50 text-[#0F766E] border border-emerald-200 hover:bg-emerald-50">
                  {admin.role}
                </Badge>
              </div>
              <div>
                <p className="text-xs text-slate-500">MFA Readiness</p>
                <Badge variant="neutral" className="mt-0.5">
                  {sessionInfo.mfaEnabled ? "ENABLED" : "NOT YET CONFIGURED"}
                </Badge>
              </div>
              <div>
                <p className="text-xs text-slate-500">Last Login</p>
                <p className="font-mono text-xs">
                  {sessionInfo.lastLoginAt
                    ? sessionInfo.lastLoginAt.slice(0, 19).replace("T", " ") + " UTC"
                    : "Current session"}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Session Expires</p>
                <p className="font-mono text-xs">
                  {new Date(sessionInfo.expiresAt * 1000)
                    .toISOString()
                    .slice(0, 19)
                    .replace("T", " ")}{" "}
                  UTC
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              Administrator Multi-Factor Authentication (MFA) must be enabled
              before granting production administrator access.
            </div>

            <Button
              type="button"
              variant="outline"
              onClick={handleLogout}
              className="gap-2 text-red-700 hover:bg-red-50"
            >
              <LogOut className="h-4 w-4" />
              Sign Out of Admin Portal
            </Button>
          </CardContent>
        </Card>

        <Card className="border-[#E5E7EB] bg-white shadow-xs">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <KeyRound className="h-4 w-4 text-[#0F766E]" />
              Change Administrator Password
            </CardTitle>
          </CardHeader>
          <CardContent>
            {feedback && (
              <div
                role="status"
                className={`mb-4 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                  feedback.type === "success"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-red-200 bg-red-50 text-red-700"
                }`}
              >
                {feedback.message}
              </div>
            )}

            <form onSubmit={handlePasswordChange} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="current-pw">Current Password</Label>
                <div className="relative">
                  <Input
                    id="current-pw"
                    type={showCurrent ? "text" : "password"}
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="h-11 pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrent((p) => !p)}
                    aria-label="Toggle current password visibility"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500"
                  >
                    {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="new-pw">New Password (min 8 chars)</Label>
                <div className="relative">
                  <Input
                    id="new-pw"
                    type={showNew ? "text" : "password"}
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="h-11 pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((p) => !p)}
                    aria-label="Toggle new password visibility"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500"
                  >
                    {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="confirm-new-pw">Confirm New Password</Label>
                <div className="relative">
                  <Input
                    id="confirm-new-pw"
                    type={showConfirm ? "text" : "password"}
                    required
                    minLength={8}
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    className="h-11 pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((p) => !p)}
                    aria-label="Toggle confirm password visibility"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500"
                  >
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                disabled={submitting}
                className="h-11 w-full bg-[#0F766E] text-white hover:bg-[#0D655E]"
              >
                {submitting ? "Updating Password..." : "Update Password"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </AdminShell>
  );
}
