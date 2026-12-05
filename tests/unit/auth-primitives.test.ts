import { describe, expect, it } from "vitest";
import {
  isValidTzPhone,
  maskTzPhone,
  normalizeTzPhone,
} from "@/lib/phone";
import {
  createSessionJwt,
  generateOtpCode,
  getOtpExpiresAt,
  hashOtpCode,
  hashPassword,
  isDevOtpDisplayEnabled,
  OTP_ALPHABET,
  OTP_EXPIRY_MS,
  OTP_LENGTH,
  SESSION_DURATION_SECONDS,
  verifyOtpHash,
  verifyPassword,
  verifySessionJwt,
} from "@/lib/auth";

describe("Tanzanian Phone Normalization", () => {
  it("normalizes all supported Tanzanian mobile formats to E.164 (+255...)", () => {
    expect(normalizeTzPhone("0712345678")).toBe("+255712345678");
    expect(normalizeTzPhone("0655 123 456")).toBe("+255655123456");
    expect(normalizeTzPhone("255784998877")).toBe("+255784998877");
    expect(normalizeTzPhone("+255622112233")).toBe("+255622112233");
    expect(normalizeTzPhone(" +255-713-000-111 ")).toBe("+255713000111");
  });

  it("rejects invalid prefixes, wrong lengths, and non-Tanzanian numbers", () => {
    expect(normalizeTzPhone("")).toBeNull();
    expect(normalizeTzPhone("0222112233")).toBeNull(); // Dar landline
    expect(normalizeTzPhone("071234567")).toBeNull(); // Too short
    expect(normalizeTzPhone("07123456789")).toBeNull(); // Too long
    expect(normalizeTzPhone("+254712345678")).toBeNull(); // Kenya
    expect(isValidTzPhone("0754111222")).toBe(true);
    expect(isValidTzPhone("12345")).toBe(false);
  });

  it("masks phone numbers cleanly for UI display", () => {
    expect(maskTzPhone("+255712345678")).toBe("+255 712 ••• 678");
    expect(maskTzPhone("0712345678")).toBe("+255 712 ••• 678");
  });
});

describe("OTP Generation, Expiration & Hashing", () => {
  it("generates 6-char uppercase alphanumeric OTPs without ambiguous chars (O, 0, I, 1)", () => {
    const samples = new Set<string>();
    for (let i = 0; i < 300; i++) {
      const otp = generateOtpCode();
      expect(otp).toHaveLength(OTP_LENGTH);
      expect(otp).toMatch(/^[A-Z2-9]{6}$/);
      expect(otp).not.toMatch(/[O0I1]/);
      for (const ch of otp) {
        expect(OTP_ALPHABET.includes(ch)).toBe(true);
      }
      samples.add(otp);
    }
    // High entropy check
    expect(samples.size).toBeGreaterThan(295);
  });

  it("sets OTP expiration strictly to 10 minutes from creation", () => {
    const base = new Date("2026-12-04T10:00:00.000Z");
    const expires = getOtpExpiresAt(base);
    expect(expires.getTime() - base.getTime()).toBe(OTP_EXPIRY_MS);
    expect(expires.toISOString()).toBe("2026-12-04T10:10:00.000Z");
  });

  it("verifies OTP hashes in constant time and binds hash to phone and purpose", () => {
    const phone = "+255712345678";
    const hash = hashOtpCode({
      phone,
      purpose: "REGISTRATION",
      code: "a7k2m9",
    });

    expect(hash).not.toContain("A7K2M9");
    expect(
      verifyOtpHash(hash, {
        phone,
        purpose: "REGISTRATION",
        code: "A7K2M9",
      })
    ).toBe(true);

    // Lowercase user input matches uppercase normalized hash
    expect(
      verifyOtpHash(hash, {
        phone,
        purpose: "REGISTRATION",
        code: "a7k2m9",
      })
    ).toBe(true);

    // Wrong code fails
    expect(
      verifyOtpHash(hash, {
        phone,
        purpose: "REGISTRATION",
        code: "A7K2M8",
      })
    ).toBe(false);

    // Wrong purpose fails
    expect(
      verifyOtpHash(hash, {
        phone,
        purpose: "PASSWORD_RESET",
        code: "A7K2M9",
      })
    ).toBe(false);

    // Wrong phone fails
    expect(
      verifyOtpHash(hash, {
        phone: "+255799999999",
        purpose: "REGISTRATION",
        code: "A7K2M9",
      })
    ).toBe(false);
  });
});

describe("Argon2id Password Hashing", () => {
  it("hashes and verifies strong passwords including special characters", async () => {
    const plain = "Tajiri#2026!Dar_es_Salaam$";
    const hashed = await hashPassword(plain);

    expect(hashed.startsWith("$argon2id$")).toBe(true);
    expect(hashed).not.toContain(plain);

    expect(await verifyPassword(hashed, plain)).toBe(true);
    expect(await verifyPassword(hashed, "Tajiri#2026!Dar_es_Salaam?")).toBe(false);
    expect(await verifyPassword(null, plain)).toBe(false);
  });

  it("rejects passwords shorter than 8 characters", async () => {
    await expect(hashPassword("short7!")).rejects.toThrow();
  });
});

describe("Encrypted JWT Session & Dev OTP Gate", () => {
  it("creates an encrypted JWT valid for 1 hour (3600s) and rejects after expiry", async () => {
    const baseSeconds = 1_765_000_000;
    const { token, iat, exp } = await createSessionJwt({
      ownerId: "owner_test_123",
      sessionVersion: 2,
      nowSeconds: baseSeconds,
    });

    expect(exp - iat).toBe(SESSION_DURATION_SECONDS);
    // Token is JWE (5 dot-separated parts), opaque payload
    expect(token.split(".")).toHaveLength(5);
    expect(token).not.toContain("owner_test_123");

    // Valid at +3599s
    const validDecoded = await verifySessionJwt(
      token,
      new Date((baseSeconds + 3599) * 1000)
    );
    expect(validDecoded).toEqual({
      ownerId: "owner_test_123",
      sessionVersion: 2,
      iat: baseSeconds,
      exp: baseSeconds + 3600,
    });

    // Expired at +3601s
    const expiredDecoded = await verifySessionJwt(
      token,
      new Date((baseSeconds + 3601) * 1000)
    );
    expect(expiredDecoded).toBeNull();
  });

  it("never enables dev OTP display in production even if OTP_DEV_DISPLAY=true", () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevFlag = process.env.OTP_DEV_DISPLAY;
    try {
      (process.env as Record<string, string | undefined>).NODE_ENV = "production";
      process.env.OTP_DEV_DISPLAY = "true";
      expect(isDevOtpDisplayEnabled()).toBe(false);

      (process.env as Record<string, string | undefined>).NODE_ENV = "development";
      process.env.OTP_DEV_DISPLAY = "false";
      expect(isDevOtpDisplayEnabled()).toBe(false);

      (process.env as Record<string, string | undefined>).NODE_ENV = "development";
      process.env.OTP_DEV_DISPLAY = "true";
      expect(isDevOtpDisplayEnabled()).toBe(true);
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = prevNodeEnv;
      process.env.OTP_DEV_DISPLAY = prevFlag;
    }
  });
});
