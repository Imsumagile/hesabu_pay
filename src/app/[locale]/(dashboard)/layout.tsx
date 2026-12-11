import { Link, redirect } from "@/i18n/navigation";
import { getAuthenticatedOwnerFromCookies } from "@/lib/auth";
import { Logo } from "@/components/brand/logo";
import { LanguageToggle } from "@/components/marketing/language-toggle";
import { LogoutButton } from "@/components/dashboard/logout-button";
import {
  DashboardMobileBottomNav,
  DashboardSidebarNav,
} from "@/components/dashboard/dashboard-nav";

export default async function DashboardLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const owner = await getAuthenticatedOwnerFromCookies();

  if (!owner) {
    redirect({ href: "/login", locale });
  }

  const activeOwner = owner!;

  return (
    <div className="flex min-h-screen flex-col bg-[#FAFAFA] text-[#0B0F19]">
      {/* Top Control Header */}
      <header className="sticky top-0 z-40 border-b border-[#E5E7EB] bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/app" aria-label="Hesabu Pay Dashboard">
            <Logo />
          </Link>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <span className="hidden rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-1.5 text-xs font-semibold text-[#374151] sm:inline-block">
              {activeOwner.name}
            </span>
            <LanguageToggle />
            <LogoutButton />
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-7xl flex-1">
        <DashboardSidebarNav />

        <main className="flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:pb-8">
          {children}
        </main>
      </div>

      <DashboardMobileBottomNav />
    </div>
  );
}
