import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getAuthenticatedOwnerFromCookies } from "@/lib/auth";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";

export default async function LoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ reset?: string; reason?: string }>;
}) {
  const { locale } = await params;
  const query = await searchParams;
  const owner = await getAuthenticatedOwnerFromCookies();

  if (owner) {
    redirect({ href: "/app", locale });
  }

  const t = await getTranslations("auth");

  return (
    <AuthShell securityFootnote={t("securityFootnote")}>
      <LoginForm
        resetSuccess={query.reset === "success"}
        sessionExpired={query.reason === "expired"}
      />
    </AuthShell>
  );
}
