import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { stationSetupScript } from "./setup-script";

/**
 * Runs the real .cmd with Windows PowerShell, in a temp folder instead of C:\BurgerHouseAgent, with a fake
 * print-agent.cjs (its `check` answers like the real one) and without UAC or the scheduled task (BH_TEST_* hooks).
 */
const win = process.platform === "win32";
const NEW = `bhst_${"N".repeat(43)}`;
const OLD = `bhst_${"O".repeat(43)}`;
const SERVER = "https://pedidos.example.com";
const CONFIG = { SERVER_URL: `${SERVER}/`, STATION_TOKEN: OLD, PAPER_WIDTH: 80, CODEPAGE: "cp858", PRINTER_BACKEND: "windows", PRINTER_NAME: "POS-80", DATA_DIR: "C:\\BurgerHouseAgent\\data" };

let dirs: string[] = [];
afterEach(() => {
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
  dirs = [];
});

/** An installed agent: config.json plus a fake print-agent.cjs whose `check` accepts only `accept`. */
function installed(opts: { config?: object | null; accept?: string } = {}) {
  const root = mkdtempSync(path.join(tmpdir(), "bh-setup-"));
  dirs.push(root);
  const agent = path.join(root, "agent");
  mkdirSync(agent);
  if (opts.config !== null) writeFileSync(path.join(agent, "config.json"), JSON.stringify(opts.config ?? CONFIG, null, 2));
  writeFileSync(
    path.join(agent, "print-agent.cjs"),
    `const c = JSON.parse(require("fs").readFileSync(require("path").join(process.cwd(), "config.json"), "utf8"));
     if (c.STATION_TOKEN === ${JSON.stringify(opts.accept ?? NEW)}) { console.log("Servidor: OK (x)"); process.exit(0); }
     console.error("Token inválido o rotado: generá uno nuevo en Admin → Estaciones"); process.exit(1);`,
  );
  const file = path.join(root, "configurar-mostrador-1.cmd");
  writeFileSync(file, stationSetupScript({ token: NEW, stationName: "Mostrador 1", serverUrl: SERVER }), "utf8");
  return { agent, file, config: () => JSON.parse(readFileSync(path.join(agent, "config.json"), "utf8")) };
}

function run(file: string, agent: string) {
  const r = spawnSync("cmd.exe", ["/d", "/c", file], {
    encoding: "utf8",
    timeout: 60_000,
    env: { ...process.env, BH_TEST_DIR: agent, BH_TEST_NODE: process.execPath, BH_TEST_NO_ELEVATE: "1", BH_TEST_NO_PAUSE: "1", BH_TEST_SKIP_TASK: "1" },
  });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
}

describe.skipIf(!win)("configurar-<estación>.cmd on Windows", () => {
  it("loads the new token, keeps every other setting, says LISTO and deletes itself", () => {
    const fx = installed();
    const r = run(fx.file, fx.agent);
    expect(r.out).toContain("LISTO");
    expect(r.code).toBe(0);
    expect(fx.config()).toEqual({ ...CONFIG, STATION_TOKEN: NEW });
    expect(existsSync(fx.file)).toBe(false);
    expect(r.out).not.toContain(NEW);
  }, 70_000);

  it("on a PC without the agent it changes nothing and says why", () => {
    const fx = installed({ config: null });
    const r = run(fx.file, fx.agent);
    expect(r.code).toBe(1);
    expect(r.out).toContain("no tiene instalado el agente"); // (ASCII parts only: the pipe gets the OEM code page)
    expect(existsSync(path.join(fx.agent, "config.json"))).toBe(false);
  }, 70_000);

  it("on a PC pointed at another server it changes nothing", () => {
    const fx = installed({ config: { ...CONFIG, SERVER_URL: "https://otro.example.com" } });
    const r = run(fx.file, fx.agent);
    expect(r.code).toBe(1);
    expect(r.out).toContain("otro servidor");
    expect(fx.config().STATION_TOKEN).toBe(OLD);
  }, 70_000);

  it("when the server refuses the token it restores the previous config.json", () => {
    const fx = installed({ accept: "nadie" });
    const r = run(fx.file, fx.agent);
    expect(r.code).toBe(1);
    expect(r.out).toContain("el servidor no acept");
    expect(r.out).toContain("Token inv"); // the agent's own reason is shown...
    expect(r.out).not.toContain("NativeCommandError"); // ...without PowerShell's error dump
    expect(fx.config()).toEqual(CONFIG);
    expect(existsSync(fx.file)).toBe(false); // the token does not stay in Downloads either
  }, 70_000);
});
