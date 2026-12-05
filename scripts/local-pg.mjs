import { execFileSync, spawn } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import path from "node:path";

const PG_BIN_CANDIDATES = [
  "C:\\Program Files\\PostgreSQL\\17\\bin",
  "C:\\Program Files\\PostgreSQL\\16\\bin",
];

function findPgBin() {
  for (const dir of PG_BIN_CANDIDATES) {
    if (existsSync(path.join(dir, "postgres.exe"))) {
      return dir;
    }
  }
  return "";
}

const pgBin = findPgBin();
const exe = (name) => (pgBin ? path.join(pgBin, `${name}.exe`) : name);

const dataDir = path.resolve(process.cwd(), ".pgdata-dev");
const logFile = path.resolve(process.cwd(), ".pgdata-dev", "postgres.log");
const port = process.env.LOCAL_PG_PORT || "5433";
const action = process.argv[2] || "start";

function run(bin, args, opts = {}) {
  return execFileSync(exe(bin), args, {
    stdio: "pipe",
    encoding: "utf8",
    ...opts,
  });
}

function ensureInitialized() {
  if (!existsSync(path.join(dataDir, "PG_VERSION"))) {
    console.log("Initializing local PostgreSQL cluster in .pgdata-dev ...");
    run("initdb", [
      "-D",
      dataDir,
      "-U",
      "hesabupay",
      "-A",
      "trust",
      "--encoding=UTF8",
      "--locale=C",
    ]);
  }
}

function ensureDatabaseExists() {
  try {
    run("createdb", [
      "-h",
      "127.0.0.1",
      "-p",
      port,
      "-U",
      "hesabupay",
      "hesabupay",
    ]);
    console.log("Created database 'hesabupay'.");
  } catch (err) {
    const msg = String(err.stderr || err.message || "");
    if (!msg.includes("already exists")) {
      throw err;
    }
  }
}

function isRunning() {
  if (!existsSync(path.join(dataDir, "PG_VERSION"))) return false;
  try {
    run("pg_ctl", ["-D", dataDir, "status"]);
    return true;
  } catch {
    return false;
  }
}

if (action === "foreground") {
  ensureInitialized();
  const stalePid = path.join(dataDir, "postmaster.pid");
  if (!isRunning() && existsSync(stalePid)) {
    rmSync(stalePid, { force: true });
  }
  console.log(`Running local PostgreSQL in foreground on 127.0.0.1:${port} ...`);
  const child = spawn(
    exe("postgres"),
    ["-D", dataDir, "-p", port, "-h", "127.0.0.1"],
    { stdio: "inherit" }
  );
  setTimeout(() => {
    try {
      ensureDatabaseExists();
    } catch {
      // Ignore if still warming up
    }
  }, 1500);
  child.on("exit", (code) => process.exit(code ?? 0));
} else if (action === "start") {
  ensureInitialized();
  if (!isRunning()) {
    console.log(`Starting local PostgreSQL on 127.0.0.1:${port} ...`);
    execFileSync(
      exe("pg_ctl"),
      [
        "-D",
        dataDir,
        "-l",
        logFile,
        "-o",
        `-p ${port} -h 127.0.0.1`,
        "-w",
        "start",
      ],
      { stdio: "ignore" }
    );
  }
  ensureDatabaseExists();
  console.log("Local PostgreSQL is ready.");
} else if (action === "stop") {
  if (isRunning()) {
    run("pg_ctl", ["-D", dataDir, "-m", "fast", "-w", "stop"]);
    console.log("Stopped local PostgreSQL.");
  } else {
    console.log("Local PostgreSQL is not running.");
  }
} else {
  console.error(`Unknown action: ${action}`);
  process.exit(1);
}
