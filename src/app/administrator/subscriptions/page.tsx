import { redirect } from "next/navigation";
import { CreditCard, Lock } from "lucide-react";
import { getAuthenticatedAdminFromCookies } from "@/lib/admin/session";
import { AdminShell } from "@/components/admin/admin-shell";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

const PLANNED_CAPABILITIES = [
  "Subscription plans & pricing tiers (Boda, Bajaji, Daladala, Fleet)",
  "Billing cycles, trial periods & renewal dates",
  "Customer subscription assignments & expiry handling",
  "Payment gateway integration, invoices & receipt history",
  "Subscription revenue analytics (MRR / ARR)",
];

export default async function AdministratorSubscriptionsPlaceholderPage() {
  const admin = await getAuthenticatedAdminFromCookies();
  if (!admin) {
    redirect("/administrator/login");
  }

  return (
    <AdminShell
      admin={{
        id: admin.id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
      }}
      title="Subscriptions (Future Commercialisation)"
      subtitle="Placeholder module — billing and subscription enforcement are not implemented in this milestone"
    >
      <div className="space-y-6">
        <Card className="border-dashed border-slate-300 bg-white shadow-xs">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-base font-bold text-[#0B0F19]">
                <CreditCard className="h-5 w-5 text-[#0F766E]" />
                Subscription Management Not Yet Implemented
              </CardTitle>
              <Badge variant="neutral">FUTURE MILESTONE</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-slate-600">
            <p>
              All registered Hesabu Pay customers currently operate with full,
              unrestricted Phase 1 access. No subscription plans, billing
              tables, invoices, or trial restrictions are active.
            </p>

            <div className="rounded-xl bg-slate-50 p-4">
              <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-700">
                <Lock className="h-3.5 w-3.5 text-[#0F766E]" />
                Planned Commercialisation Scope (Awaiting Owner Requirements)
              </p>
              <ul className="list-disc space-y-1.5 pl-5 text-xs text-slate-600">
                {PLANNED_CAPABILITIES.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>
    </AdminShell>
  );
}
