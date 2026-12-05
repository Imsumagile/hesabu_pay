import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getAuthenticatedOwnerFromCookies } from "@/lib/auth";
import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/register-form";

export default async function RegisterPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const owner = await getAuthenticatedOwnerFromCookies();

  if (owner) {
    redirect({ href: "/app", locale });
  }

  const t = await getTranslations("auth");

  return (
    <AuthShell securityFootnote={t("securityFootnote")}>
      <RegisterForm />
    </AuthShell>
  );
}
