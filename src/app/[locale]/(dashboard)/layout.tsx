import { getTranslations } from "next-intl/server";
import {
  AlertTriangle,
  BarChart3,
  CarFront,
  ClipboardCheck,
  LayoutDashboard,
  Receipt,
  Settings,
} from "lucide-react";
import { Link, redirect } from "@/i18n/navigation";
import { getAuthenticatedOwnerFromCookies } from "@/lib/auth";
import { Logo } from "@/components/brand/logo";
import { LanguageToggle } from "@/components/marketing/language-toggle";
import { LogoutButton } from "@/components/dashboard/logout-button";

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
  const t = await getTranslations("dashboard.nav");

  const navItems = [
    { href: "/app", label: t("overview"), icon: LayoutDashboard },
    { href: "/app", label: t("daily"), icon: ClipboardCheck },
    { href: "/app", label: t("vehicles"), icon: CarFront },
    { href: "/app", label: t("arrears"), icon: AlertTriangle },
    { href: "/app", label: t("expenses"), icon: Receipt },
    { href: "/app", label: t("reports"), icon: BarChart3 },
    { href: "/app", label: t("settings"), icon: Settings },
  ];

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
        {/* Desktop Sidebar */}
        <aside className="hidden w-60 shrink-0 border-r border-[#E5E7EB] bg-white p-4 lg:block">
          <nav className="space-y-1" aria-label="Dashboard navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#374151] transition-colors hover:bg-[#FAFAFA] hover:text-[#0F766E]"
                >
                  <Icon className="h-4 w-4 text-[#0F766E]" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </aside>

        {/* Main Content */}
        <main className="flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:pb-8">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-4 border-t border-[#E5E7EB] bg-white px-2 py-1.5 lg:hidden"
        aria-label="Mobile navigation"
      >
        {navItems.slice(0, 4).map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              className="flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-lg text-[11px] font-semibold text-[#374151] hover:text-[#0F766E]"
            >
              <Icon className="h-4 w-4 text-[#0F766E]" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
