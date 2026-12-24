"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { stationSetupFilename, stationSetupScript } from "@/lib/stations/setup-script";

/**
 * One-time display of a plain station token. It only lives in the action state
 * (React memory): never in a URL, cookie or storage, and it is gone on reload.
 */
export function TokenPanel({ token, title, setup }: { token: string; title: string; /** Offer «Configurar esta PC» for this station. */ setup?: { stationName: string } }) {
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  const [downloaded, setDownloaded] = useState<"yes" | "no" | null>(null);

  /** Builds the .cmd in the browser (the token never leaves this page) and downloads it. */
  function downloadSetup() {
    if (!setup) return;
    try {
      const body = stationSetupScript({ token, stationName: setup.stationName, serverUrl: window.location.origin });
      const url = URL.createObjectURL(new Blob([body], { type: "application/octet-stream" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = stationSetupFilename(setup.stationName);
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setDownloaded("yes");
    } catch {
      setDownloaded("no");
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(token);
      setCopied("yes");
    } catch {
      setCopied("no");
    }
  }

  return (
    <div role="status" className="flex flex-col gap-2 rounded-xl border border-cheddar-400 bg-cheddar-400/20 p-4">
      <p className="font-display text-base font-bold">{title}</p>
      <p className="text-sm font-semibold text-state-error">Guardalo ahora: no se vuelve a mostrar.</p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          readOnly
          aria-label="Token de la estación"
          value={token}
          onFocus={(e) => e.currentTarget.select()}
          className="min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 py-2 font-mono text-xs break-all"
        />
        <Button type="button" variant="secondary" onClick={copy}>
          Copiar token
        </Button>
      </div>
      {copied === "yes" ? <p className="text-sm text-green-800">Copiado al portapapeles.</p> : null}
      {copied === "no" ? (
        <p className="text-sm text-ink-muted">No se pudo copiar automáticamente: seleccioná el texto y copialo a mano.</p>
      ) : null}
      {setup ? (
        <div className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-3">
          <p className="text-sm font-semibold">¿Estás en la PC de la impresora de esta estación?</p>
          <Button type="button" onClick={downloadSetup} className="self-start">
            Configurar esta PC
          </Button>
          {downloaded === "yes" ? (
            <p className="text-sm text-green-800">
              Abrí el archivo descargado con doble clic y tocá <strong>Sí</strong> cuando Windows pida permiso. Si aparece
              «Windows protegió su PC», tocá <strong>Más información → Ejecutar de todas formas</strong>. Carga el token,
              reinicia la impresión y se borra solo.
            </p>
          ) : (
            <p className="text-xs text-ink-muted">
              Descarga un archivo que carga este token en el agente de impresión de esta PC: doble clic y listo, sin PowerShell.
            </p>
          )}
          {downloaded === "no" ? <p className="text-sm text-state-error">No se pudo armar el archivo: copiá el token y cargalo a mano.</p> : null}
        </div>
      ) : null}
      <p className="text-xs text-ink-muted">O pegalo en la configuración del Print Agent de esta estación.</p>
    </div>
  );
}
