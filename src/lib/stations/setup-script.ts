/**
 * "Configurar esta PC": a double-click .cmd, built in the admin's browser right after a token is generated or rotated,
 * that loads the new token into the Print Agent already installed on the station's PC (C:\BurgerHouseAgent) without
 * PowerShell knowledge. It elevates itself (UAC), refuses to touch a PC without the agent or pointed at another server,
 * changes ONLY STATION_TOKEN in config.json, checks it against the server (restoring the old file if the server says
 * no), restarts the agent and deletes itself so the token does not stay in Downloads.
 *
 * Layout: an ASCII batch header (elevation, run, self-delete) and, after the marker line, the PowerShell script, which
 * the header reads from this same file. Test hooks (BH_TEST_*) only change paths and skip UAC / the scheduled task.
 */

const TOKEN_RE = /^bhst_[A-Za-z0-9_-]{43}$/;
const MARKER = "##BH-SCRIPT##";

/** PowerShell single-quoted literal: also the typographic quotes PowerShell treats as quotes; no line breaks. */
function psLiteral(value: string): string {
  return `'${value.replace(/[\r\n]+/g, " ").replace(/[\u2018\u2019\u201A\u201B']/g, "''")}'`;
}

function serverOrigin(serverUrl: string): string {
  let url: URL;
  try {
    url = new URL(serverUrl);
  } catch {
    throw new Error("Servidor inválido");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Servidor inválido");
  return url.origin;
}

const BATCH = [
  "@echo off",
  "setlocal",
  "rem The Burger House 828: carga el token nuevo de la estacion en el agente de impresion de esta PC.",
  'set "BH_SELF=%~f0"',
  "net session >nul 2>&1 && goto :run",
  'if "%BH_TEST_NO_ELEVATE%"=="1" goto :run',
  "echo Windows va a pedir permiso de administrador: toca Si.",
  `powershell -NoProfile -Command "try { Start-Process -FilePath $env:BH_SELF -Verb RunAs -ErrorAction Stop } catch { Write-Host 'Sin el permiso de administrador no se puede configurar. Volve a abrir el archivo y toca Si.'; Read-Host 'Enter para cerrar' }"`,
  "exit /b",
  ":run",
  `powershell -NoProfile -ExecutionPolicy Bypass -Command "$t = [IO.File]::ReadAllText($env:BH_SELF, [Text.Encoding]::UTF8); $m = '##' + 'BH-SCRIPT##'; Invoke-Expression $t.Substring($t.IndexOf($m) + $m.Length)"`,
  'set "BH_CODE=%errorlevel%"',
  'if not "%BH_TEST_NO_PAUSE%"=="1" pause',
  '(goto) 2>nul & del "%~f0" & exit /b %BH_CODE%',
];

function powershell(values: { token: string; station: string; server: string }): string[] {
  return [
    "$ErrorActionPreference = 'Stop'",
    `$station = ${psLiteral(values.station)}`,
    `$server = ${psLiteral(values.server)}`,
    `$token = ${psLiteral(values.token)}`,
    "$dir = 'C:\\BurgerHouseAgent'",
    "if ($env:BH_TEST_DIR) { $dir = $env:BH_TEST_DIR }",
    "$cfg = Join-Path $dir 'config.json'",
    "$cjs = Join-Path $dir 'print-agent.cjs'",
    "$log = Join-Path $dir 'data\\logs\\agent.log'",
    "$task = 'BurgerHouseAgent'",
    "$useTask = $env:BH_TEST_SKIP_TASK -ne '1'",
    "function Fail([string]$why) { Write-Host ''; Write-Host \"  NO SE CONFIGURÓ: $why\" -ForegroundColor Red; Write-Host ''; exit 1 }",
    "function Stop-Agent {",
    "  if (-not $useTask) { return }",
    "  try { Stop-ScheduledTask -TaskName $task -ErrorAction SilentlyContinue } catch { }",
    "  Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" -ErrorAction SilentlyContinue |",
    "    Where-Object { $_.CommandLine -and $_.CommandLine.IndexOf($cjs, [StringComparison]::OrdinalIgnoreCase) -ge 0 } |",
    "    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }",
    "}",
    "function Start-Agent {",
    "  if (-not $useTask) { return $true }",
    "  if (-not (Get-ScheduledTask -TaskName $task -ErrorAction SilentlyContinue)) { return $false }",
    "  $offset = 0",
    "  if (Test-Path -LiteralPath $log) { $offset = (Get-Item -LiteralPath $log).Length }",
    "  Start-ScheduledTask -TaskName $task",
    "  $deadline = (Get-Date).AddSeconds(30)",
    "  while ((Get-Date) -lt $deadline) {",
    "    if (Test-Path -LiteralPath $log) {",
    "      try {",
    "        $fs = [IO.File]::Open($log, 'Open', 'Read', 'ReadWrite')",
    "        try { if ($fs.Length -gt $offset) { [void]$fs.Seek($offset, 'Begin'); if ((New-Object IO.StreamReader($fs, [Text.Encoding]::UTF8)).ReadToEnd() -match 'Agente conectado') { return $true } } } finally { $fs.Dispose() }",
    "      } catch { }",
    "    }",
    "    Start-Sleep -Milliseconds 700",
    "  }",
    "  return $false",
    "}",
    "",
    "Write-Host ''",
    "Write-Host \"Configurando el token de la estación «$station» en esta PC\" -ForegroundColor Cyan",
    "if (-not (Test-Path -LiteralPath $cfg)) { Fail \"esta PC no tiene instalado el agente de impresión (falta $cfg). Abrí este archivo en la PC que tiene la impresora de «$station». No se cambió nada.\" }",
    "$old = [IO.File]::ReadAllBytes($cfg)",
    "try { $conf = [Text.Encoding]::UTF8.GetString($old).TrimStart([char]0xFEFF) | ConvertFrom-Json } catch { Fail \"no se pudo leer $cfg. No se cambió nada.\" }",
    "$current = ([string]$conf.SERVER_URL).TrimEnd('/')",
    "if ($current -ne $server) { Fail \"esta PC está configurada para otro servidor ($current), no para $server. No se cambió nada.\" }",
    "",
    "# Node: el mismo que usa la tarea programada; si no, el portable o el del sistema.",
    "$node = $null",
    "if ($env:BH_TEST_NODE) { $node = $env:BH_TEST_NODE }",
    "elseif ($useTask) { $t = Get-ScheduledTask -TaskName $task -ErrorAction SilentlyContinue; if ($t -and $t.Actions.Count -gt 0) { $node = [Environment]::ExpandEnvironmentVariables($t.Actions[0].Execute).Trim('\"') } }",
    "if (-not $node -or -not (Test-Path -LiteralPath $node)) { $node = Join-Path $dir 'node\\node.exe' }",
    "if (-not (Test-Path -LiteralPath $node)) { $c = Get-Command node -ErrorAction SilentlyContinue | Select-Object -First 1; if ($c) { $node = $c.Source } else { Fail 'no se encontró Node.js en esta PC. No se cambió nada.' } }",
    "",
    "Write-Host '  Deteniendo el agente...'",
    "Stop-Agent",
    "if ($conf.PSObject.Properties.Name -contains 'STATION_TOKEN') { $conf.STATION_TOKEN = $token } else { $conf | Add-Member -NotePropertyName STATION_TOKEN -NotePropertyValue $token }",
    "[IO.File]::WriteAllText($cfg, ($conf | ConvertTo-Json), (New-Object Text.UTF8Encoding($false)))",
    "",
    "Write-Host '  Verificando el token nuevo con el servidor...'",
    // A plain Process (not `& node 2>&1`): PowerShell 5.1 would wrap the agent's stderr in a scary NativeCommandError.
    "$psi = New-Object Diagnostics.ProcessStartInfo",
    "$psi.FileName = $node",
    "$psi.Arguments = '\"' + $cjs + '\" check'",
    "$psi.WorkingDirectory = $dir",
    "$psi.UseShellExecute = $false",
    "$psi.RedirectStandardOutput = $true",
    "$psi.RedirectStandardError = $true",
    "$psi.StandardOutputEncoding = [Text.Encoding]::UTF8",
    "$psi.StandardErrorEncoding = [Text.Encoding]::UTF8",
    "$p = [Diagnostics.Process]::Start($psi)",
    "$stdout = $p.StandardOutput.ReadToEndAsync()",
    "$stderr = $p.StandardError.ReadToEnd()",
    "if (-not $p.WaitForExit(60000)) { try { $p.Kill() } catch { } }",
    "$out = ($stdout.Result + $stderr) -replace 'bhst_[A-Za-z0-9_-]{8,}', 'bhst_***'",
    "if ($out -notmatch 'Servidor: OK') {",
    "  Write-Host $out",
    "  [IO.File]::WriteAllBytes($cfg, $old)",
    "  [void](Start-Agent)",
    "  Fail 'el servidor no aceptó el token (arriba está el motivo). Se dejó la configuración como estaba: generá un token nuevo en Admin > Estaciones y descargá el archivo otra vez.'",
    "}",
    "if ($out -match 'ATENCIÓN') { Write-Host $out; Write-Host '  [AVISO] El token quedó cargado, pero revisá el aviso de arriba (impresora).' -ForegroundColor Yellow }",
    "",
    "Write-Host '  Iniciando el agente...'",
    "if (Start-Agent) {",
    "  Write-Host ''",
    "  Write-Host \"  LISTO: la estación «$station» quedó configurada y conectada.\" -ForegroundColor Green",
    "} else {",
    "  Write-Host ''",
    "  Write-Host \"  El token quedó cargado, pero el agente no avisó que se conectó en 30 segundos. Reiniciá la PC; si sigue sin imprimir, mirá $log.\" -ForegroundColor Yellow",
    "}",
    "Write-Host ''",
    "exit 0",
  ];
}

/** The whole .cmd (CRLF, no BOM). Throws on a malformed token or server: never builds a file that cannot work. */
export function stationSetupScript(input: { token: string; stationName: string; serverUrl: string }): string {
  if (!TOKEN_RE.test(input.token)) throw new Error("Token inválido");
  const server = serverOrigin(input.serverUrl);
  return [...BATCH, MARKER, ...powershell({ token: input.token, station: input.stationName, server })].join("\r\n") + "\r\n";
}

/** `configurar-<station>.cmd`, ASCII only (accents dropped, anything else becomes a hyphen). */
export function stationSetupFilename(stationName: string): string {
  const slug = stationName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `configurar-${slug || "estacion"}.cmd`;
}
