import { notFound, redirect } from "next/navigation";
import { getAuthenticatedAdminFromCookies } from "@/lib/admin/session";
import { getPlatformCustomerDetail } from "@/lib/admin/customers-service";
import { CustomerDetailClient } from "@/components/admin/customer-detail-client";

export const dynamic = "force-dynamic";

export default async function AdministratorCustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const admin = await getAuthenticatedAdminFromCookies();
  if (!admin) {
    redirect("/administrator/login");
  }

  const { id } = await params;
  const detail = await getPlatformCustomerDetail(id);
  if (!detail) {
    notFound();
  }

  return (
    <CustomerDetailClient
      admin={{
        id: admin.id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
      }}
      initialDetail={detail}
    />
  );
}
