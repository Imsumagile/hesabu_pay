import { NextRequest } from "next/server";
import { z } from "zod";
import {
  enforcePostSecurity,
  formatZodErrorResponse,
  jsonNoStore,
  parseJsonBody,
} from "@/app/api/v1/auth/_helpers";
import { changeAdminPassword } from "@/lib/admin/auth-service";
import {
  requireAdminApiSession,
  setAdminSessionCookie,
} from "@/lib/admin/session";

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required."),
    newPassword: z
      .string()
      .min(8, "New password must be at least 8 characters long."),
    confirmNewPassword: z.string().min(1, "Confirm your new password."),
  })
  .refine((v) => v.newPassword === v.confirmNewPassword, {
    path: ["confirmNewPassword"],
    message: "New passwords do not match.",
  });

export async function POST(request: NextRequest) {
  const csrfError = enforcePostSecurity(request);
  if (csrfError) return csrfError;

  const auth = await requireAdminApiSession(request);
  if (!auth.ok) return auth.response;

  const parsed = await parseJsonBody(request);
  if (!parsed.ok) return parsed.response;

  const validation = changePasswordSchema.safeParse(parsed.body);
  if (!validation.success) {
    return formatZodErrorResponse(validation.error);
  }

  const result = await changeAdminPassword({
    adminId: auth.admin.id,
    currentPassword: validation.data.currentPassword,
    newPassword: validation.data.newPassword,
  });

  if (!result.ok) {
    return jsonNoStore(
      {
        ok: false,
        code: result.code,
        message:
          result.code === "INVALID_CURRENT_PASSWORD"
            ? "Current password is incorrect."
            : "Failed to change password.",
      },
      result.status
    );
  }

  const response = jsonNoStore({
    ok: true,
    sessionVersion: result.data.sessionVersion,
  });
  setAdminSessionCookie(response, result.data.sessionToken);
  return response;
}
