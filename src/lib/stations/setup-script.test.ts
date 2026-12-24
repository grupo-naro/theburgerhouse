import { describe, expect, it } from "vitest";
import { stationSetupFilename, stationSetupScript } from "./setup-script";

const TOKEN = `bhst_${"A".repeat(20)}-_${"b".repeat(21)}`;
const script = () => stationSetupScript({ token: TOKEN, stationName: "Mostrador 1", serverUrl: "https://pedidos.example.com/" });

describe("stationSetupScript", () => {
  it("is a double-click .cmd: starts with @echo off, no BOM, CRLF line endings only", () => {
    const s = script();
    expect(s.startsWith("@echo off\r\n")).toBe(true);
    expect(s.charCodeAt(0)).not.toBe(0xfeff);
    expect(s.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
    // cmd.exe parses the header with the OEM code page: it must be plain ASCII.
    expect(s.slice(0, s.indexOf("##BH-SCRIPT##"))).toMatch(/^[\x00-\x7f]*$/);
  });

  it("carries the token exactly once, the station name and the server it was downloaded from (no trailing slash)", () => {
    const s = script();
    expect(s.split(TOKEN)).toHaveLength(2);
    expect(s).toContain("$station = 'Mostrador 1'");
    expect(s).toContain("$server = 'https://pedidos.example.com'");
  });

  it("asks for elevation, removes itself at the end and only changes STATION_TOKEN", () => {
    const s = script();
    expect(s).toContain("-Verb RunAs");
    expect(s).toContain('(goto) 2>nul & del "%~f0"');
    expect(s).toContain("STATION_TOKEN");
    expect(s).not.toMatch(/PRINTER_NAME\s*=/);
  });

  it("escapes quotes in the station name (PowerShell single-quoted string)", () => {
    const s = stationSetupScript({ token: TOKEN, stationName: "Lo de O'Brien", serverUrl: "https://x.example" });
    expect(s).toContain("$station = 'Lo de O''Brien'");
  });

  it("refuses a malformed token or a non-http server", () => {
    expect(() => stationSetupScript({ token: "bhst_corto", stationName: "M", serverUrl: "https://x.example" })).toThrow();
    expect(() => stationSetupScript({ token: `${TOKEN}'`, stationName: "M", serverUrl: "https://x.example" })).toThrow();
    expect(() => stationSetupScript({ token: TOKEN, stationName: "M", serverUrl: "javascript:alert(1)" })).toThrow();
  });
});

describe("stationSetupFilename", () => {
  it("is ASCII, lowercase and names the station", () => {
    expect(stationSetupFilename("Mostrador 1")).toBe("configurar-mostrador-1.cmd");
    expect(stationSetupFilename("Delivery Ñandú #2")).toBe("configurar-delivery-nandu-2.cmd");
    expect(stationSetupFilename("???")).toBe("configurar-estacion.cmd");
  });
});
