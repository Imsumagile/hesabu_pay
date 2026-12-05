import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { db } from "@/lib/db";
import { hashOpaqueToken, RESET_AUTH_COOKIE_NAME } from "@/lib/auth";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export default async function ResetPasswordPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const cookieStore = await cookies();
  const rawResetToken = cookieStore.get(RESET_AUTH_COOKIE_NAME)?.value;

  if (!rawResetToken) {
    redirect({ href: "/forgot-password", locale });
  }

  const tokenHash = hashOpaqueToken(rawResetToken!, "pw-reset");
  const validResetRecord = await db.passwordResetToken.findFirst({
    where: {
      tokenHash,
      usedAt: null,
      expiresAt: { gt: new Date() },
    },
    select: { id: true },
  });

  if (!validResetRecord) {
    redirect({ href: "/forgot-password", locale });
  }

  const t = await getTranslations("auth");

  return (
    <AuthShell securityFootnote={t("securityFootnote")}>
      <ResetPasswordForm />
    </AuthShell>
  );
}
