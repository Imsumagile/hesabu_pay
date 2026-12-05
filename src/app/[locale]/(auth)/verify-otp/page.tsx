import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import {
  isDevOtpDisplayEnabled,
  OTP_CHALLENGE_COOKIE_NAME,
  verifyOtpChallengeJwt,
} from "@/lib/auth";
import { maskTzPhone } from "@/lib/phone";
import { AuthShell } from "@/components/auth/auth-shell";
import { VerifyOtpForm } from "@/components/auth/verify-otp-form";

export default async function VerifyOtpPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ flow?: string }>;
}) {
  const { locale } = await params;
  const query = await searchParams;
  const cookieStore = await cookies();

  const challengeCookie = cookieStore.get(OTP_CHALLENGE_COOKIE_NAME)?.value;
  const challenge = challengeCookie
    ? await verifyOtpChallengeJwt(challengeCookie)
    : null;

  if (!challenge) {
    const fallbackHref =
      query.flow === "recovery" ? "/forgot-password" : "/register";
    redirect({ href: fallbackHref, locale });
  }

  const activeChallenge = challenge!;
  const resolvedFlow: "register" | "recovery" =
    activeChallenge.purpose === "PASSWORD_RESET" ? "recovery" : "register";

  const devOtp = isDevOtpDisplayEnabled() ? activeChallenge.devOtp : undefined;
  const t = await getTranslations("auth");

  return (
    <AuthShell securityFootnote={t("securityFootnote")}>
      <VerifyOtpForm
        flow={resolvedFlow}
        maskedPhone={maskTzPhone(activeChallenge.phone)}
        initialExpiresAtMs={activeChallenge.expiresAtMs}
        initialDevOtp={devOtp}
      />
    </AuthShell>
  );
}
