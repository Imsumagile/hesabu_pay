import { sendBeemSms } from "./beem";

export interface SendSmsInput {
  to: string;
  message: string;
  isSensitiveOtp?: boolean;
}

export interface SendSmsResult {
  ok: boolean;
  providerRef?: string;
  error?: string;
}

export interface SmsProvider {
  sendSms(input: SendSmsInput): Promise<SendSmsResult>;
}

class MockSmsProvider implements SmsProvider {
  async sendSms(input: SendSmsInput): Promise<SendSmsResult> {
    const providerRef = `mock_${Date.now()}`;
    // Never log raw OTPs or sensitive bodies in any environment (Section 12 rule 9)
    if (process.env.NODE_ENV === "development" && !input.isSensitiveOtp) {
      console.info(`[SMS:MOCK] Queued message (${providerRef})`);
    }
    return { ok: true, providerRef };
  }
}

class BeemSmsProvider implements SmsProvider {
  async sendSms(input: SendSmsInput): Promise<SendSmsResult> {
    return sendBeemSms({
      recipientPhone: input.to,
      message: input.message,
    });
  }
}

export function getSmsProvider(): SmsProvider {
  const providerName = (process.env.SMS_PROVIDER || "mock").toLowerCase();

  if (providerName === "beem") {
    return new BeemSmsProvider();
  }

  if (process.env.NODE_ENV === "production" && providerName !== "beem") {
    console.warn(
      "[SMS] SMS_PROVIDER is not set to 'beem' in production; using mock provider."
    );
  }

  return new MockSmsProvider();
}

export function formatOtpSmsMessage(params: {
  locale: "sw" | "en";
  purpose: "REGISTRATION" | "PASSWORD_RESET";
  expiryMinutes: number;
  otpCode: string;
}): string {
  const { locale, purpose, expiryMinutes, otpCode } = params;

  if (locale === "en") {
    const actionLabel =
      purpose === "REGISTRATION" ? "account verification" : "password reset";
    return `HESABU PAY: Your ${actionLabel} code is ${otpCode}. Valid for ${expiryMinutes} minutes. Never share this code.`;
  }

  const actionSw =
    purpose === "REGISTRATION"
      ? "uthibitisho wa akaunti"
      : "kubadilisha nenosiri";
  return `HESABU PAY: Namba yako ya ${actionSw} ni ${otpCode}. Inaisha baada ya dakika ${expiryMinutes}. Usimpe mtu yeyote.`;
}
