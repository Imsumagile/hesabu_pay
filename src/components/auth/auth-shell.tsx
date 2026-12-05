import * as React from "react";
import { ShieldCheck } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Logo } from "@/components/brand/logo";
import { LanguageToggle } from "@/components/marketing/language-toggle";

interface AuthShellProps {
  children: React.ReactNode;
  securityFootnote: string;
}

export function AuthShell({ children, securityFootnote }: AuthShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-[#FAFAFA] text-[#0B0F19]">
      <header className="border-b border-[#E5E7EB] bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/" aria-label="Hesabu Pay Home">
            <Logo />
          </Link>
          <LanguageToggle />
        </div>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-md">{children}</div>

        <div className="mt-6 flex items-center justify-center gap-2 text-center text-xs text-[#6B7280]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#0F766E]" />
          <span>{securityFootnote}</span>
        </div>
      </main>
    </div>
  );
}
