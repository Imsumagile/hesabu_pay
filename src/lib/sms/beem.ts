export interface BeemSendParams {
  recipientPhone: string;
  message: string;
}

export interface BeemSendResponse {
  ok: boolean;
  providerRef?: string;
  error?: string;
}

export async function sendBeemSms(
  params: BeemSendParams
): Promise<BeemSendResponse> {
  const apiKey = process.env.BEEM_API_KEY;
  const secretKey = process.env.BEEM_SECRET_KEY;
  const senderId = process.env.BEEM_SENDER_ID || "INFO";

  if (!apiKey || !secretKey) {
    return {
      ok: false,
      error: "Missing BEEM_API_KEY or BEEM_SECRET_KEY configuration.",
    };
  }

  // Beem expects international digits without leading '+'
  const destAddr = params.recipientPhone.replace(/^\+/, "");
  const basicAuth = Buffer.from(`${apiKey}:${secretKey}`).toString("base64");

  try {
    const response = await fetch("https://apisms.beem.africa/v1/send", {
      method: "POST",
      headers: {
        Authorization: `Basic ${basicAuth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        source_addr: senderId,
        encoding: 0,
        schedule_time: "",
        message: params.message,
        recipients: [
          {
            recipient_id: 1,
            dest_addr: destAddr,
          },
        ],
      }),
    });

    if (!response.ok) {
      return {
        ok: false,
        error: `Beem HTTP ${response.status}`,
      };
    }

    const data = (await response.json()) as { request_id?: string | number };
    return {
      ok: true,
      providerRef: data.request_id ? String(data.request_id) : `beem_${Date.now()}`,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Beem network error",
    };
  }
}
