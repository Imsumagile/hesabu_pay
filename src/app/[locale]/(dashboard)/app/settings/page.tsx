import { redirect } from "@/i18n/navigation";
import { getAuthenticatedOwnerFromCookies } from "@/lib/auth";
import { SettingsView } from "@/components/settings/settings-view";

export default async function SettingsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const owner = await getAuthenticatedOwnerFromCookies();

  if (!owner) {
    redirect({ href: "/login", locale });
  }

  const activeOwner = owner!;

  return (
    <SettingsView
      initialName={activeOwner.name}
      phone={activeOwner.phone}
      initialLanguage={activeOwner.language}
      initialSmsEnabled={activeOwner.smsEnabled}
    />
  );
}
