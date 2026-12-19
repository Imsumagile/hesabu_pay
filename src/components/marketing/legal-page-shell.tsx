import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Logo } from "@/components/brand/logo";
import { LanguageToggle } from "@/components/marketing/language-toggle";

export function LegalPageShell({
  locale,
  title,
  lastUpdated,
  subtitle,
  otherHref,
  otherLabel,
  children,
}: {
  locale: "sw" | "en";
  title: string;
  lastUpdated: string;
  subtitle: string;
  otherHref: "/terms" | "/privacy";
  otherLabel: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#0B0F19]">
      <header className="sticky top-0 z-30 border-b border-[#E5E7EB] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link href="/" className="inline-flex items-center">
            <Logo />
          </Link>
          <div className="flex items-center gap-3">
            <Link
              href={otherHref}
              className="text-xs font-semibold text-[#0F766E] hover:underline sm:text-sm"
            >
              {otherLabel}
            </Link>
            <LanguageToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F766E] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            {locale === "sw" ? "Rudi Nyumbani" : "Back to Home"}
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-[#0F766E] border border-emerald-200">
            <ShieldCheck className="h-3.5 w-3.5" />
            Tanzania PDPA 2022
          </span>
        </div>

        <article className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-xs sm:p-10">
          <header className="border-b border-[#E5E7EB] pb-6">
            <h1 className="text-2xl font-bold tracking-tight text-[#0B0F19] sm:text-3xl">
              {title}
            </h1>
            <p className="mt-2 font-mono text-xs text-slate-500">
              {lastUpdated}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-[#4B5563]">
              {subtitle}
            </p>
          </header>

          <div className="mt-8 space-y-7 text-sm leading-relaxed text-[#374151]">
            {children}
          </div>
        </article>
      </main>
    </div>
  );
}
