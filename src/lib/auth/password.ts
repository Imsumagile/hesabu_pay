import { hash, type Options, verify } from "@node-rs/argon2";

// Algorithm.Argon2id === 2 in @node-rs/argon2 (ambient const enum safe under isolatedModules)
const ARGON2ID_OPTIONS: Options = {
  algorithm: 2,
  memoryCost: 19456, // 19 MiB (OWASP recommended baseline)
  timeCost: 2,
  parallelism: 1,
};

let dummyHashPromise: Promise<string> | null = null;

function getDummyArgon2Hash(): Promise<string> {
  if (!dummyHashPromise) {
    dummyHashPromise = hash(
      "hesabu-pay-dummy-timing-equalizer-password!",
      ARGON2ID_OPTIONS
    );
  }
  return dummyHashPromise;
}

export async function hashPassword(plainPassword: string): Promise<string> {
  if (!plainPassword || plainPassword.length < 8) {
    throw new Error("Password must be at least 8 characters long.");
  }
  return hash(plainPassword, ARGON2ID_OPTIONS);
}

/**
 * Verifies a plain password against a stored Argon2id hash.
 * When no hash exists (unknown phone or legacy passwordless account), executes
 * a dummy Argon2id verification to equalize response timing and prevent enumeration.
 */
export async function verifyPassword(
  storedHash: string | null | undefined,
  plainPassword: string
): Promise<boolean> {
  if (!storedHash) {
    const dummy = await getDummyArgon2Hash();
    try {
      await verify(dummy, plainPassword || "invalid");
    } catch {
      // Ignore dummy verification errors
    }
    return false;
  }

  try {
    return await verify(storedHash, plainPassword);
  } catch {
    return false;
  }
}
