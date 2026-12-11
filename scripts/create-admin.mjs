#!/usr/bin/env node
/**
 * Secure CLI Provisioning Script for Hesabu Pay Initial SUPER_ADMIN Account.
 *
 * Usage:
 *   node --env-file=.env scripts/create-admin.mjs --email admin@hesabupay.co.tz --name "Platform Owner"
 *
 * Password is read securely from interactive masked stdin prompt or ADMIN_INITIAL_PASSWORD env var.
 * Never hardcode credentials or commit admin passwords.
 */
import readline from "node:readline";
import { PrismaClient } from "@prisma/client";
import { hash } from "@node-rs/argon2";

const ARGON2ID_OPTIONS = {
  algorithm: 2,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
};

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--email" && argv[i + 1]) {
      out.email = argv[++i];
    } else if (arg === "--name" && argv[i + 1]) {
      out.name = argv[++i];
    }
  }
  return out;
}

function promptQuestion(question) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return new Promise((resolve) => {
    rl.question(question, (ans) => {
      rl.close();
      resolve(ans.trim());
    });
  });
}

function promptPasswordHidden(question) {
  return new Promise((resolve) => {
    const stdin = process.stdin;
    const stdout = process.stdout;
    stdout.write(question);
    if (!stdin.isTTY) {
      const rl = readline.createInterface({ input: stdin });
      rl.question("", (line) => {
        rl.close();
        resolve(line.trim());
      });
      return;
    }

    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let value = "";
    const onData = (ch) => {
      if (ch === "\n" || ch === "\r" || ch === "\u0004") {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.removeListener("data", onData);
        stdout.write("\n");
        resolve(value);
      } else if (ch === "\u0003") {
        process.exit(1);
      } else if (ch === "\u007f" || ch === "\b") {
        value = value.slice(0, -1);
      } else {
        value += ch;
      }
    };
    stdin.on("data", onData);
  });
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const rawEmail =
    args.email ||
    process.env.ADMIN_INITIAL_EMAIL ||
    (await promptQuestion("Super Admin Email: "));
  const rawName =
    args.name ||
    process.env.ADMIN_INITIAL_NAME ||
    (await promptQuestion("Super Admin Full Name: "));
  const password =
    process.env.ADMIN_INITIAL_PASSWORD ||
    (await promptPasswordHidden("Super Admin Password (min 8 chars): "));

  const email = rawEmail.trim().toLowerCase();
  const name = rawName.trim();

  if (!email || !email.includes("@")) {
    console.error("Error: Valid email address is required.");
    process.exit(1);
  }
  if (!name || name.length < 2) {
    console.error("Error: Full name (at least 2 characters) is required.");
    process.exit(1);
  }
  if (!password || password.length < 8) {
    console.error("Error: Password must be at least 8 characters long.");
    process.exit(1);
  }

  const db = new PrismaClient();
  try {
    const existing = await db.adminUser.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      console.error(`Error: Administrator with email ${email} already exists.`);
      process.exit(1);
    }

    const passwordHash = await hash(password, ARGON2ID_OPTIONS);
    const created = await db.$transaction(async (tx) => {
      const admin = await tx.adminUser.create({
        data: {
          email,
          name,
          passwordHash,
          role: "SUPER_ADMIN",
          isActive: true,
          sessionVersion: 0,
        },
        select: { id: true, email: true, name: true, role: true },
      });

      await tx.adminAuditLog.create({
        data: {
          adminId: admin.id,
          adminEmail: admin.email,
          action: "ADMIN_CREATED",
          targetType: "ADMIN_USER",
          targetId: admin.id,
          outcome: "SUCCESS",
          reason: "CLI_SUPER_ADMIN_PROVISIONING",
        },
      });

      return admin;
    });

    console.log(
      `Provisioned ${created.role} account: ${created.name} <${created.email}> (id=${created.id})`
    );
  } finally {
    await db.$disconnect();
  }
}

main().catch((err) => {
  console.error("Failed to provision admin:", err instanceof Error ? err.message : err);
  process.exit(1);
});
