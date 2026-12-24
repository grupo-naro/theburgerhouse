import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { hashStationToken } from "../src/lib/stations/token";
import { findStation } from "./helpers/db";
import { shot } from "./helpers/shots";
import { authFile } from "./helpers/users";

test.use({ storageState: authFile("admin") });

const uid = () => `${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
const card = (page: Page, name: string): Locator => page.locator(`div[aria-label="${name}"]`);
const tokenInput = (scope: Page | Locator): Locator => scope.getByLabel("Token de la estación");

test("seeded stations show that they have no token yet", async ({ page }) => {
  await page.goto("/admin/estaciones");
  await expect(page.getByRole("heading", { name: "Estaciones", level: 1 })).toBeVisible();
  const seeded = card(page, "Mostrador 1");
  await expect(seeded).toContainText("Sin token — generá uno");
  await expect(seeded.getByRole("button", { name: "Generar token" })).toBeVisible();
  expect((await findStation("Mostrador 1")).tokenHash).toBeNull();
  await shot(page, "admin-estaciones");
});

test("create a station: one-time token panel, gone after reload; rotate gives a new token", async ({ page }) => {
  const name = `Estación ${uid()}`;
  await page.goto("/admin/estaciones");
  await page.getByLabel("Nombre", { exact: true }).fill(name);
  await page.getByLabel("Tipo").selectOption("delivery");
  await page.getByRole("button", { name: "Crear estación" }).click();

  const panel = page.getByRole("status").filter({ hasText: "Guardalo ahora" });
  await expect(panel).toBeVisible();
  await expect(panel).toContainText("no se vuelve a mostrar");
  const first = await tokenInput(panel).inputValue();
  expect(first).toMatch(/^bhst_[A-Za-z0-9_-]{43}$/);
  expect((await findStation(name)).tokenHash).toBe(hashStationToken(first));
  await shot(page, "admin-estaciones-token");

  // reload: the token is gone, the row shows a token exists
  await page.reload();
  await expect(page.getByLabel("Token de la estación")).toHaveCount(0);
  expect(await page.content()).not.toContain(first);
  const stationCard = card(page, name);
  await expect(stationCard).toContainText("Token activo");
  await expect(stationCard).toContainText("Nunca conectada");

  // rotate (two steps: confirmation)
  await stationCard.getByRole("button", { name: "Rotar token" }).click();
  await expect(stationCard).toContainText("deja de funcionar al instante");
  await stationCard.getByRole("button", { name: "Confirmar rotación" }).click();
  const second = await tokenInput(stationCard).inputValue();
  expect(second).toMatch(/^bhst_/);
  expect(second).not.toBe(first);
  const stored = (await findStation(name)).tokenHash;
  expect(stored).toBe(hashStationToken(second));
  expect(stored).not.toBe(hashStationToken(first));
});

test("after rotating, «Configurar esta PC» downloads the .cmd for that station with the new token", async ({ page, baseURL }) => {
  const name = `Caja ${uid()}`;
  await page.goto("/admin/estaciones");
  await page.getByLabel("Nombre", { exact: true }).fill(name);
  await page.getByRole("button", { name: "Crear estación" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Guardalo ahora" })).toBeVisible();
  await page.reload();

  const stationCard = card(page, name);
  await stationCard.getByRole("button", { name: "Rotar token" }).click();
  await expect(stationCard).toContainText("Configurar esta PC"); // the confirmation explains the easy way
  await stationCard.getByRole("button", { name: "Confirmar rotación" }).click();
  const token = await tokenInput(stationCard).inputValue();

  const [download] = await Promise.all([page.waitForEvent("download"), stationCard.getByRole("button", { name: "Configurar esta PC" }).click()]);
  expect(download.suggestedFilename()).toBe(`configurar-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.cmd`);
  const file = readFileSync((await download.path())!, "utf8");
  expect(file.startsWith("@echo off")).toBe(true);
  expect(file).toContain(`$token = '${token}'`);
  expect(file).toContain(`$station = '${name}'`);
  expect(file).toContain(`$server = '${new URL(baseURL!).origin}'`);
  await expect(stationCard).toContainText("doble clic");
  await shot(page, "admin-estaciones-configurar");

  // Windows: the downloaded file, run against the REAL bundled agent and this server, loads the token and checks it.
  if (process.platform === "win32") {
    const root = mkdtempSync(path.join(tmpdir(), "bh-configurar-"));
    try {
      const agentDir = path.join(root, "agent");
      mkdirSync(agentDir);
      copyFileSync(path.resolve("packages/print-agent/dist/print-agent.cjs"), path.join(agentDir, "print-agent.cjs"));
      const before = { SERVER_URL: new URL(baseURL!).origin, STATION_TOKEN: `bhst_${"x".repeat(43)}`, PRINTER_BACKEND: "file", OUTPUT_DIR: path.join(root, "out"), DATA_DIR: path.join(root, "data") };
      writeFileSync(path.join(agentDir, "config.json"), JSON.stringify(before));
      const cmd = path.join(root, download.suggestedFilename());
      copyFileSync((await download.path())!, cmd);
      const r = spawnSync("cmd.exe", ["/d", "/c", cmd], {
        encoding: "utf8",
        timeout: 90_000,
        env: { ...process.env, BH_TEST_DIR: agentDir, BH_TEST_NODE: process.execPath, BH_TEST_NO_ELEVATE: "1", BH_TEST_NO_PAUSE: "1", BH_TEST_SKIP_TASK: "1" },
      });
      expect(`${r.stdout}${r.stderr}`).toContain("LISTO");
      expect(JSON.parse(readFileSync(path.join(agentDir, "config.json"), "utf8"))).toEqual({ ...before, STATION_TOKEN: token });
      expect(existsSync(cmd)).toBe(false);
      expect((await findStation(name)).lastSeenAt).not.toBeNull(); // the real `check` reached the server with the new token
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }
});

test("generate the first token of a seeded station", async ({ page }) => {
  await page.goto("/admin/estaciones");
  const seeded = card(page, "Delivery 1");
  await seeded.getByRole("button", { name: "Generar token" }).click();
  await seeded.getByRole("button", { name: "Confirmar" }).click();
  await expect(tokenInput(seeded)).toHaveValue(/^bhst_/);
  await expect(seeded).toContainText("Token activo");
  expect((await findStation("Delivery 1")).tokenHash).toMatch(/^[0-9a-f]{64}$/);
});

test("a duplicate station name shows a field error; renaming works", async ({ page }) => {
  const name = `Dup ${uid()}`;
  await page.goto("/admin/estaciones");
  await page.getByLabel("Nombre", { exact: true }).fill(name);
  await page.getByRole("button", { name: "Crear estación" }).click();
  await expect(tokenInput(page)).toBeVisible();

  await page.getByLabel("Nombre", { exact: true }).fill(name);
  await page.getByRole("button", { name: "Crear estación" }).click();
  await expect(page.getByText("Ya existe una estación con ese nombre").first()).toBeVisible();

  await page.goto("/admin/estaciones");
  const stationCard = card(page, name);
  await stationCard.getByRole("button", { name: "Renombrar" }).click();
  await page.getByLabel(`Nombre de ${name}`).fill(`${name} bis`);
  await page.getByRole("button", { name: "Guardar nombre" }).click();
  await expect(page.getByRole("heading", { name: `${name} bis`, level: 2 })).toBeVisible();
  expect((await findStation(`${name} bis`)).tokenHash).toMatch(/^[0-9a-f]{64}$/);
});

test("@mobile stations page is usable on a phone", async ({ page }) => {
  await page.goto("/admin/estaciones");
  await expect(page.getByRole("heading", { name: "Estaciones", level: 1 })).toBeVisible();
  await page.getByLabel("Nombre", { exact: true }).fill(`Móvil ${uid()}`);
  await page.getByRole("button", { name: "Crear estación" }).click();
  await expect(tokenInput(page)).toBeVisible();
  await shot(page, "admin-estaciones-mobile");
});
