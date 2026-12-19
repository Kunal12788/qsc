# SSR Print Station - the background print program (hidden, starts with Windows)
# It keeps asking the cloud for work; the cloud answers the moment something is sent, so a
# print starts at once. Each printer of this PC prints on its own (two printers print at the
# same time). Tags come as TSC commands and are handed to QZ Tray on this PC (signed, so QZ
# Tray prints them without asking). Bills and receipts are drawn as a sharp picture by
# Microsoft Edge (hidden, kept open) and printed.
# Before printing it checks the printer: switched off, out of paper or jammed, the job waits
# (the sender sees why) and prints when the printer is back. "Printed" is said only when
# Windows has really sent the job to the printer.
# It tells the cloud how each printer is (ready / off / out of paper). A printer counts as off
# when its USB connection is gone or it does not answer on the network, even if Windows still
# says "Ready". It updates itself from
# the website. It starts with Windows as a Scheduled Task named "SSR Print Station" (older PCs
# start it from the Startup folder). If the super admin removes this station, it stops and
# removes its own auto-start (the task and the old Startup file).

$ErrorActionPreference = 'Continue'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$logFile = Join-Path $dir 'station.log'

# Only one copy runs at a time
$mutex = New-Object System.Threading.Mutex($false, 'Local\SSRPrintStation')
if (-not $mutex.WaitOne(0)) { exit }

$cfg = Get-Content -Raw -Path (Join-Path $dir 'config.json') | ConvertFrom-Json
$work = Join-Path $dir 'work'
New-Item -ItemType Directory -Force -Path $work | Out-Null
Add-Type -AssemblyName System.Drawing

# Everything a print job needs. The same text runs in the main loop and in each job's own
# thread (so one printer waiting never holds up another).
$Lib = @'
function Log($text) {
  try {
    if ((Test-Path $logFile) -and (Get-Item $logFile).Length -gt 1MB) { Move-Item -Force $logFile ($logFile + '.old') }
    Add-Content -Path $logFile -Value ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '  ' + $text)
  } catch {}
}

# Calls a database function of the print station; returns its answer (UTF-8 read by hand)
function Rpc([string]$name, $body, [int]$timeout = 30) {
  $headers = @{ apikey = $cfg.anonKey; Authorization = ('Bearer ' + $cfg.anonKey) }
  $url = $cfg.supabaseUrl.TrimEnd('/') + '/rest/v1/rpc/' + $name
  $json = $body | ConvertTo-Json -Depth 6 -Compress
  $bytes = [System.Text.Encoding]::UTF8.GetBytes($json)
  $resp = Invoke-WebRequest -UseBasicParsing -Method Post -Uri $url -Headers $headers -ContentType 'application/json; charset=utf-8' -Body $bytes -TimeoutSec $timeout
  return ([System.Text.Encoding]::UTF8.GetString($resp.RawContentStream.ToArray()) | ConvertFrom-Json)
}

function Report($jobId, [bool]$ok, $problem) {
  for ($try = 0; $try -lt 5; $try++) {
    try { Rpc 'ssr_print_station_report' @{ p_key = $cfg.key; p_job = $jobId; p_ok = $ok; p_error = $problem } 20 | Out-Null; return }
    catch { Start-Sleep -Seconds 3 }
  }
  Log "Could not report job $jobId"
}

# Says what a job is waiting for; answers the job's status now (CANCELLED: the sender cancelled it)
function Progress($jobId, [string]$note) {
  try { $r = Rpc 'ssr_print_station_progress' @{ p_key = $cfg.key; p_job = $jobId; p_note = $note } 20; return [string]$r.status }
  catch { return 'UNKNOWN' }
}

# Is the printer really there? Windows often still says "Ready" for a USB printer that is
# switched off or unplugged, so the connection itself is checked:
#  - USB: Windows' own list of USB printer connections. While the printer is on and plugged in,
#    its connection (port USB001, USB002 ...) is "Linked"; switched off or unplugged, the
#    "Linked" mark is gone.
#  - Network (TCP/IP port): the printer must answer on its network port.
# Answers 'YES', 'NO' or '' (could not tell: then Windows' own answer is used).
$script:usbSeen = $null; $script:usbAt = [DateTime]::MinValue
$script:netSeen = @{}
function Usb-Ports {
  if ($script:usbSeen -and ((Get-Date) - $script:usbAt).TotalSeconds -lt 3) { return $script:usbSeen }
  $known = @{}; $linked = @{}
  $base = 'HKLM:\SYSTEM\CurrentControlSet\Control\DeviceClasses\{28d78fad-5a12-11d1-ae5b-0000f803a8c2}'
  try {
    foreach ($k in @(Get-ChildItem -Path $base -ErrorAction Stop)) {
      # The port is "Base Name" + "Port Number" (USB + 1 = USB001); some Windows keep "Port Name"
      $port = $null
      try {
        $dp = Get-ItemProperty -Path (Join-Path $k.PSPath '#\Device Parameters') -ErrorAction Stop
        if ($dp.'Port Name') { $port = [string]$dp.'Port Name' }
        elseif ($dp.'Base Name' -and $null -ne $dp.'Port Number') { $port = ('{0}{1:D3}' -f [string]$dp.'Base Name', [int]$dp.'Port Number') }
      } catch { }
      if (-not $port) { continue }
      $port = ([string]$port).Trim().ToUpper()
      $known[$port] = $true
      $l = $null
      try { $l = (Get-ItemProperty -Path (Join-Path $k.PSPath '#\Control') -Name 'Linked' -ErrorAction Stop).Linked } catch { }
      if ([int]$l -eq 1) { $linked[$port] = $true }
    }
  } catch { }
  $script:usbSeen = @{ known = $known; linked = $linked }; $script:usbAt = Get-Date
  return $script:usbSeen
}
function Net-Answers([string]$hostName, [int]$port) {
  $key = $hostName + ':' + $port
  $c = $script:netSeen[$key]
  if ($c -and ((Get-Date) - $c.at).TotalSeconds -lt 15) { return $c.ok }
  $ok = $false
  try {
    $tcp = New-Object System.Net.Sockets.TcpClient
    $task = $tcp.ConnectAsync($hostName, $port)
    $ok = $task.Wait(800) -and $tcp.Connected
    $tcp.Close()
  } catch { $ok = $false }
  $script:netSeen[$key] = @{ ok = $ok; at = Get-Date }
  return $ok
}
function Connected-Of($p) {
  try {
    $portName = ([string]$p.PortName).Trim().ToUpper()
    if (-not $portName) { return '' }
    if ($portName -match '^USB\d+') {
      $u = Usb-Ports
      if (-not $u.known.ContainsKey($portName)) { return '' }
      if ($u.linked.ContainsKey($portName)) { return 'YES' } else { return 'NO' }
    }
    # Standard network ports only (RAW 9100 / LPR 515); WSD and other ports are left to Windows
    if ($portName -match '^(IP6_|WSD)') { return '' }
    $tp = Get-CimInstance -ClassName Win32_TCPIPPrinterPort -Filter ("Name='" + ($p.PortName -replace "'", "''") + "'") -ErrorAction Stop | Select-Object -First 1
    if ($tp -and $tp.HostAddress -and ([int]$tp.Protocol -eq 1 -or [int]$tp.Protocol -eq 2)) {
      $n = if ([int]$tp.Protocol -eq 2) { 515 } elseif ([int]$tp.PortNumber -gt 0) { [int]$tp.PortNumber } else { 9100 }
      if (Net-Answers ([string]$tp.HostAddress) $n) { return 'YES' } else { return 'NO' }
    }
  } catch { }
  return ''
}

# How a Windows printer is: READY, OFF, PAPER_OUT, ERROR, PAUSED or NOT_FOUND (+ words for people)
# -Cable: also check the USB / network connection (for the status shown on the website; a
# print job itself is never held back by it)
function State-Of($p, [switch]$Cable) {
  if (-not $p) { return @{ state = 'NOT_FOUND'; text = 'Not installed on this PC' } }
  $err = [int]$p.DetectedErrorState
  if ($p.WorkOffline -or [int]$p.PrinterStatus -eq 7 -or [int]$p.ExtendedPrinterStatus -eq 7 -or $err -eq 9) { return @{ state = 'OFF'; text = 'Printer is off or not connected' } }
  if ($Cable -and (Connected-Of $p) -eq 'NO') { return @{ state = 'OFF'; text = 'Printer is switched off or its cable is out' } }
  if ($err -eq 4) { return @{ state = 'PAPER_OUT'; text = 'Out of paper' } }
  if ($err -eq 8) { return @{ state = 'ERROR'; text = 'Paper jam' } }
  if ($err -eq 7) { return @{ state = 'ERROR'; text = 'Printer cover is open' } }
  if ($err -eq 6) { return @{ state = 'ERROR'; text = 'No ink / ribbon' } }
  if ($err -eq 10 -or $err -eq 11) { return @{ state = 'ERROR'; text = 'Printer needs attention' } }
  if ([int]$p.ExtendedPrinterStatus -eq 8 -or [int]$p.PrinterStatus -eq 6) { return @{ state = 'PAUSED'; text = 'Paused in Windows' } }
  return @{ state = 'READY'; text = 'Ready' }
}
function Get-PrinterState([string]$name) {
  try { $p = Get-CimInstance -ClassName Win32_Printer -ErrorAction Stop | Where-Object { $_.Name -eq $name } | Select-Object -First 1 }
  catch { return @{ state = 'READY'; text = '' } }  # Windows could not say: do not hold the job up
  return (State-Of $p)
}
function Get-PrinterStates {
  $names = @($cfg.printers | Where-Object { $_ } | ForEach-Object { [string]$_.name } | Select-Object -Unique)
  if (-not $names.Count) { return @() }
  try { $all = @(Get-CimInstance -ClassName Win32_Printer -ErrorAction Stop) } catch { return @() }
  return @($names | ForEach-Object { $n = $_; $s = State-Of ($all | Where-Object { $_.Name -eq $n } | Select-Object -First 1) -Cable; @{ name = $n; state = $s.state; text = $s.text } })
}

# Waits until the printer can print. Returns READY, MISSING, CANCELLED or GONE.
function Wait-PrinterReady([string]$printer, $jobId) {
  $lastNote = $null; $lastSaid = [DateTime]::MinValue
  while ($true) {
    $s = Get-PrinterState $printer
    if ($s.state -eq 'NOT_FOUND') { return 'MISSING' }
    if ($s.state -eq 'READY') { if ($lastNote) { Progress $jobId '' | Out-Null }; return 'READY' }
    $note = $s.text + ' - waiting. It prints as soon as the printer is ready.'
    if ($note -ne $lastNote -or ((Get-Date) - $lastSaid).TotalSeconds -gt 30) {
      $st = Progress $jobId $note
      if ($st -eq 'CANCELLED') { return 'CANCELLED' }
      if ($st -eq 'GONE') { return 'GONE' }
      if ($note -ne $lastNote) { Log ("Waiting: " + $printer + ": " + $s.text) }
      $lastNote = $note; $lastSaid = Get-Date
    }
    Start-Sleep -Seconds 2
  }
}

# After Windows took the job: waits until it has really gone to the printer.
# Returns PRINTED or CANCELLED (then the job is taken out of the Windows queue too).
function Wait-Spooled([string]$printer, [string]$docName, $jobId) {
  $lastNote = $null; $lastSaid = Get-Date
  while ($true) {
    $sj = $null
    try { $sj = Get-CimInstance -ClassName Win32_PrintJob -ErrorAction Stop | Where-Object { $_.Document -eq $docName -and $_.Name -like ($printer + ',*') } | Select-Object -First 1 } catch { return 'PRINTED' }
    if (-not $sj) { return 'PRINTED' }
    $jobStatus = [string]$sj.JobStatus
    if ($jobStatus -match 'Printed|Deleting|Deleted') { return 'PRINTED' }
    $note = ''
    if ($jobStatus -match 'Error|Offline|Paper|Paused|Intervention|Blocked') {
      $s = Get-PrinterState $printer
      $why = if ($s.state -ne 'READY' -and $s.text) { $s.text } else { 'The printer is not printing' }
      $note = $why + ' - waiting. It prints as soon as the printer is ready.'
    } else {
      $s = Get-PrinterState $printer
      if ($s.state -ne 'READY' -and $s.state -ne 'NOT_FOUND') { $note = $s.text + ' - waiting. It prints as soon as the printer is ready.' }
    }
    if ($note -ne $lastNote -or ((Get-Date) - $lastSaid).TotalSeconds -gt 30) {
      $st = Progress $jobId $note
      if ($st -eq 'CANCELLED' -or $st -eq 'GONE') {
        try { $sj | Remove-CimInstance -ErrorAction Stop } catch {}
        return 'CANCELLED'
      }
      if ($note -and $note -ne $lastNote) { Log ("Waiting: " + $printer + ": " + $note) }
      $lastNote = $note; $lastSaid = Get-Date
    }
    Start-Sleep -Milliseconds 700
  }
}

# ---- Bills and receipts: the page is drawn by Microsoft Edge (hidden), then printed ----
function Find-Edge {
  foreach ($p in @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe", "$env:LOCALAPPDATA\Microsoft\Edge\Application\msedge.exe")) {
    if ($p -and (Test-Path $p)) { return $p }
  }
  try { $p = (Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\msedge.exe' -ErrorAction Stop).'(default)'; if ($p -and (Test-Path $p)) { return $p } } catch {}
  return $null
}

# Returns the picture's path, or throws with the problem. profile: Edge's own folder for this printer.
function Render-Page($doc, [string]$name, [string]$profile = 'edge') {
  $edge = Find-Edge
  if (-not $edge) { throw 'Microsoft Edge is not installed on this PC (it draws the bill / receipt).' }
  $html = Join-Path $work ($name + '.html')
  $png = Join-Path $work ($name + '.png')
  Remove-Item -Force -ErrorAction SilentlyContinue $png
  [System.IO.File]::WriteAllText($html, [string]$doc.html, (New-Object System.Text.UTF8Encoding($false)))
  $w = [int][Math]::Round([double]$doc.pageWmm / 25.4 * 96)
  $h = [int][Math]::Ceiling([double]$doc.heightMm / 25.4 * 96)
  $scale = 3
  while ($scale -gt 1 -and ($h * $scale) -gt 16000) { $scale-- }
  $edgeArgs = @('--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    ('--user-data-dir="' + (Join-Path $dir ($profile + '-once')) + '"'), "--force-device-scale-factor=$scale", "--window-size=$w,$h", '--virtual-time-budget=3000',
    ('--screenshot="' + $png + '"'), ('"file:///' + ($html -replace '\\', '/') + '"'))
  $p = Start-Process -FilePath $edge -ArgumentList $edgeArgs -PassThru -WindowStyle Hidden
  if (-not $p.WaitForExit(90000)) { try { $p.Kill() } catch {}; throw 'Drawing the page took too long.' }
  if (-not (Test-Path $png)) { throw 'Microsoft Edge could not draw the page.' }
  return $png
}

# ---- A hidden Edge kept open for this printer: a page is drawn in a fraction of a second ----
# (talks to Edge through its DevTools connection; if anything goes wrong, Render-Page is used)
$script:cdp = $null
function Cdp-Receive([int]$timeoutMs = 15000) {
  $ErrorActionPreference = 'Stop'
  $ws = $script:cdp.ws
  $buf = New-Object byte[] 262144
  $ms = New-Object System.IO.MemoryStream
  do {
    $seg = New-Object System.ArraySegment[byte] -ArgumentList @(, $buf)
    $t = $ws.ReceiveAsync($seg, [System.Threading.CancellationToken]::None)
    if (-not $t.Wait($timeoutMs)) { throw 'Edge did not answer in time.' }
    $r = $t.Result
    $ms.Write($buf, 0, $r.Count)
  } while (-not $r.EndOfMessage)
  $txt = [System.Text.Encoding]::UTF8.GetString($ms.ToArray())
  # A big picture: taken out by hand (too big for ConvertFrom-Json in Windows PowerShell)
  if ($txt.Length -gt 500000) {
    $id = [int]([regex]::Match($txt, '"id":(\d+)').Groups[1].Value)
    $i = $txt.IndexOf('"data":"') + 8; $j = $txt.IndexOf('"', $i)
    return [pscustomobject]@{ id = $id; result = [pscustomobject]@{ data = $txt.Substring($i, $j - $i) } }
  }
  return ($txt | ConvertFrom-Json)
}
function Cdp-Call([string]$method, $params, [int]$timeoutMs = 15000) {
  $ErrorActionPreference = 'Stop'
  $script:cdp.id++
  $id = $script:cdp.id
  $msg = @{ id = $id; method = $method; params = $params } | ConvertTo-Json -Depth 8 -Compress
  $bytes = [System.Text.Encoding]::UTF8.GetBytes($msg)
  $seg = New-Object System.ArraySegment[byte] -ArgumentList @(, $bytes)
  if (-not $script:cdp.ws.SendAsync($seg, [System.Net.WebSockets.WebSocketMessageType]::Text, $true, [System.Threading.CancellationToken]::None).Wait($timeoutMs)) { throw 'Edge did not take the command.' }
  while ($true) {
    $m = Cdp-Receive $timeoutMs
    if ($m.id -eq $id) {
      if ($m.error) { throw ('Edge: ' + $m.error.message) }
      return $m.result
    }
    if ($m.method) { [void]$script:cdp.events.Add([string]$m.method) }
  }
}
function Cdp-WaitEvent([string]$name, [int]$timeoutMs = 15000) {
  $ErrorActionPreference = 'Stop'
  $until = (Get-Date).AddMilliseconds($timeoutMs)
  while ($true) {
    if ($script:cdp.events.Contains($name)) { [void]$script:cdp.events.Remove($name); return }
    $left = [int](($until - (Get-Date)).TotalMilliseconds)
    if ($left -le 0) { throw ('Edge: no ' + $name) }
    $m = Cdp-Receive $left
    if ($m.method) { [void]$script:cdp.events.Add([string]$m.method) }
  }
}
function Cdp-Stop {
  if ($script:cdp) {
    try { $script:cdp.ws.Dispose() } catch {}
    try { if (-not $script:cdp.proc.HasExited) { $script:cdp.proc.Kill() } } catch {}
  }
  $script:cdp = $null
}
function Cdp-Start([string]$profile) {
  $ErrorActionPreference = 'Stop'
  Cdp-Stop
  $edge = Find-Edge
  if (-not $edge) { throw 'Microsoft Edge is not installed on this PC (it draws the bill / receipt).' }
  $l = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, 0); $l.Start(); $port = $l.LocalEndpoint.Port; $l.Stop()
  $edgeArgs = @('--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    ('--user-data-dir="' + (Join-Path $dir $profile) + '"'), "--remote-debugging-port=$port", '--remote-allow-origins=*', 'about:blank')
  $proc = Start-Process -FilePath $edge -ArgumentList $edgeArgs -PassThru -WindowStyle Hidden
  $target = $null
  for ($i = 0; $i -lt 100 -and -not $target; $i++) {
    try { $list = Invoke-RestMethod -UseBasicParsing -Uri "http://127.0.0.1:$port/json/list" -TimeoutSec 2; $target = $list | ForEach-Object { $_ } | Where-Object { $_.type -eq 'page' -and $_.webSocketDebuggerUrl } | Select-Object -First 1 } catch {}
    if (-not $target) { Start-Sleep -Milliseconds 100 }
  }
  if (-not $target) { try { $proc.Kill() } catch {}; throw 'Edge did not start.' }
  $ws = New-Object System.Net.WebSockets.ClientWebSocket
  if (-not $ws.ConnectAsync([Uri][string]$target.webSocketDebuggerUrl, [System.Threading.CancellationToken]::None).Wait(5000)) { try { $proc.Kill() } catch {}; throw 'Could not reach Edge.' }
  $script:cdp = @{ proc = $proc; ws = $ws; id = 0; events = (New-Object System.Collections.ArrayList); profile = $profile }
  [void](Cdp-Call 'Page.enable' @{})
}
# Draws the page with the Edge kept open; returns the picture's path (or throws)
function Render-PageFast($doc, [string]$name, [string]$profile) {
  $ErrorActionPreference = 'Stop'
  if (-not $script:cdp -or $script:cdp.proc.HasExited -or $script:cdp.ws.State -ne 'Open') { Cdp-Start $profile }
  $html = Join-Path $work ($name + '.html')
  $png = Join-Path $work ($name + '.png')
  [System.IO.File]::WriteAllText($html, [string]$doc.html, (New-Object System.Text.UTF8Encoding($false)))
  $w = [int][Math]::Round([double]$doc.pageWmm / 25.4 * 96)
  $h = [int][Math]::Ceiling([double]$doc.heightMm / 25.4 * 96)
  $scale = 3
  while ($scale -gt 1 -and ($h * $scale) -gt 16000) { $scale-- }
  $script:cdp.qzLoaded = $false
  [void](Cdp-Call 'Emulation.setDeviceMetricsOverride' @{ width = $w; height = $h; deviceScaleFactor = $scale; mobile = $false })
  $script:cdp.events.Clear()
  [void](Cdp-Call 'Page.navigate' @{ url = ('file:///' + ($html -replace '\\', '/')) })
  Cdp-WaitEvent 'Page.loadEventFired' 20000
  try { [void](Cdp-Call 'Runtime.evaluate' @{ expression = 'document.fonts ? document.fonts.ready.then(function(){return 1}) : 1'; awaitPromise = $true } 5000) } catch {}
  $shot = Cdp-Call 'Page.captureScreenshot' @{ format = 'png'; captureBeyondViewport = $true; clip = @{ x = 0; y = 0; width = $w; height = $h; scale = 1 } } 30000
  [System.IO.File]::WriteAllBytes($png, [Convert]::FromBase64String([string]$shot.data))
  return $png
}
# The fast way first; if Edge kept open misbehaves, start it afresh for this page (the old way)
function Draw-Page($doc, [string]$name, [string]$profile) {
  try { return (Render-PageFast $doc $name $profile) }
  catch { Log ("Fast drawing did not work (" + $_.Exception.Message + "); drawing the slower way."); Cdp-Stop; return (Render-Page $doc $name $profile) }
}

# ---- Tags: the TSC commands are handed to QZ Tray on this PC ----
# QZ Tray only prints without asking if the request is signed with a certificate it trusts: the
# setup made one for this PC (qz-cert.pem / qz-key.pem) and gave it to QZ Tray (override.crt).
# A small page in the hidden Edge loads QZ Tray's own library, signs and prints.
$QzPage = @"
<!DOCTYPE html><html><head><meta charset="utf-8"><title>SSR QZ</title><script src="qz-tray.js"></script>
<script>
var ssrQzReady = null;
function ssrB64(buf) { var b = new Uint8Array(buf), s = ''; for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s); }
function ssrSetup(cert, keyPem) {
  if (ssrQzReady) return ssrQzReady;
  ssrQzReady = (async function () {
    if (!window.qz) throw new Error('The QZ Tray library did not load.');
    var der = Uint8Array.from(atob(keyPem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')), function (c) { return c.charCodeAt(0); });
    var key = await crypto.subtle.importKey('pkcs8', der.buffer, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-512' }, false, ['sign']);
    qz.security.setCertificatePromise(function (resolve) { resolve(cert); });
    qz.security.setSignatureAlgorithm('SHA512');
    qz.security.setSignaturePromise(function (toSign) {
      return function (resolve, reject) {
        crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(toSign)).then(function (sig) { resolve(ssrB64(sig)); }, reject);
      };
    });
  })();
  ssrQzReady.catch(function () { ssrQzReady = null; });
  return ssrQzReady;
}
async function ssrQzPrint(printer, data, jobName, cert, keyPem) {
  await ssrSetup(cert, keyPem);
  if (!qz.websocket.isActive()) await qz.websocket.connect({ retries: 2, delay: 1 });
  var cfg = qz.configs.create(printer, { jobName: jobName });
  await qz.print(cfg, [{ type: 'raw', format: 'command', flavor: 'plain', data: data }]);
  return 'ok';
}
async function ssrQzRaster(printer, png, jobName, cert, keyPem) {
  await ssrSetup(cert, keyPem);
  if (!qz.websocket.isActive()) await qz.websocket.connect({ retries: 2, delay: 1 });
  var cfg = qz.configs.create(printer, { jobName: jobName });
  await qz.print(cfg, [
    { type: 'raw', format: 'command', flavor: 'plain', data: '\x1B@\x1Ba\x00' },
    { type: 'raw', format: 'image', flavor: 'base64', data: png, options: { language: 'ESCPOS', dotDensity: 'double' } },
    { type: 'raw', format: 'command', flavor: 'plain', data: '\x1Bd\x04\x1DV\x42\x00' }]);
  return 'ok';
}
async function ssrQzReceipt(printer, data, logo, jobName, cert, keyPem) {
  await ssrSetup(cert, keyPem);
  if (!qz.websocket.isActive()) await qz.websocket.connect({ retries: 2, delay: 1 });
  var cfg = qz.configs.create(printer, { jobName: jobName });
  var text = { type: 'raw', format: 'command', flavor: 'plain', data: data };
  if (logo) {
    try {
      await qz.print(cfg, [
        { type: 'raw', format: 'command', flavor: 'plain', data: '\x1B@\x1Ba\x01' },
        { type: 'raw', format: 'image', flavor: 'base64', data: logo, options: { language: 'ESCPOS', dotDensity: 'double' } },
        text]);
      return 'ok';
    } catch (e) {
      if (/establish|connect|websocket/i.test(String(e && e.message || e))) throw e;
    }
  }
  await qz.print(cfg, [text]);
  return 'ok';
}
</script></head><body>SSR</body></html>
"@
function Ensure-QzFiles {
  $js = Join-Path $dir 'qz-tray.js'
  if (-not (Test-Path $js) -or (Get-Item $js).Length -lt 10000) {
    if (-not $cfg.site) { throw 'The QZ Tray library is missing. Run the print-station setup again.' }
    Invoke-WebRequest -UseBasicParsing -Uri ($cfg.site.TrimEnd('/') + '/js/qz-tray.js') -OutFile $js -TimeoutSec 60
  }
  $page = Join-Path $dir 'qz-page.html'
  [System.IO.File]::WriteAllText($page, $QzPage, (New-Object System.Text.UTF8Encoding($false)))
  $certFile = Join-Path $dir 'qz-cert.pem'; $keyFile = Join-Path $dir 'qz-key.pem'
  if (-not (Test-Path $certFile) -or -not (Test-Path $keyFile)) { throw 'QZ Tray is not set up for this print station. Run the print-station setup again on this PC.' }
  return @{ page = $page; cert = [System.IO.File]::ReadAllText($certFile); key = [System.IO.File]::ReadAllText($keyFile) }
}
function Js([string]$text) { return ($text | ConvertTo-Json -Compress) }
# Sends the TSC commands to the printer through QZ Tray. Returns null or throws with the problem.
function Send-ViaQz([string]$printer, [string]$tspl, [string]$docName, [string]$profile, [string]$receiptLogo = $null, [switch]$Receipt, [switch]$Raster) {
  $ErrorActionPreference = 'Stop'
  $f = Ensure-QzFiles
  if (-not $script:cdp -or $script:cdp.proc.HasExited -or $script:cdp.ws.State -ne 'Open') { Cdp-Start $profile }
  if (-not $script:cdp.qzLoaded) {
    $script:cdp.events.Clear()
    [void](Cdp-Call 'Page.navigate' @{ url = ('file:///' + ($f.page -replace '\\', '/')) })
    Cdp-WaitEvent 'Page.loadEventFired' 20000
    $script:cdp.qzLoaded = $true
  }
  if ($Raster) {
    $expr = 'ssrQzRaster(' + (Js $printer) + ',' + (Js $tspl) + ',' + (Js $docName) + ',' + (Js $f.cert) + ',' + (Js $f.key) + ')'
  } elseif ($Receipt) {
    $expr = 'ssrQzReceipt(' + (Js $printer) + ',' + (Js $tspl) + ',' + (Js ([string]$receiptLogo)) + ',' + (Js $docName) + ',' + (Js $f.cert) + ',' + (Js $f.key) + ')'
  } else {
    $expr = 'ssrQzPrint(' + (Js $printer) + ',' + (Js $tspl) + ',' + (Js $docName) + ',' + (Js $f.cert) + ',' + (Js $f.key) + ')'
  }
  $r = Cdp-Call 'Runtime.evaluate' @{ expression = $expr; awaitPromise = $true; returnByValue = $true } 180000
  if ($r.exceptionDetails) {
    $why = if ($r.exceptionDetails.exception -and $r.exceptionDetails.exception.description) { [string]$r.exceptionDetails.exception.description } else { [string]$r.exceptionDetails.text }
    throw ('QZ Tray: ' + (($why -split "`n")[0]))
  }
}

# Prints the picture on the printer, cut into pages of the paper's size. Returns null or the problem.
function Send-ImagePages([string]$Printer, [string]$Png, [double]$PageWmm, [double]$PageHmm, [string]$DocName) {
  $script:img = [System.Drawing.Image]::FromFile($Png)
  try {
    $pd = New-Object System.Drawing.Printing.PrintDocument
    $pd.PrinterSettings.PrinterName = $Printer
    if (-not $pd.PrinterSettings.IsValid) { return "The printer '$Printer' is not installed on this PC." }
    $pd.DocumentName = $DocName
    # Only for testing the program: print into PDF files instead of paper
    if ($env:SSR_TEST_PRINT_DIR) { $pd.PrinterSettings.PrintToFile = $true; $pd.PrinterSettings.PrintFileName = (Join-Path $env:SSR_TEST_PRINT_DIR (($DocName -replace '[^A-Za-z0-9-]', '_') + '.pdf')) }
    # A landscape page (wider than tall: the A4 landscape Office use lot sheet): this station
    # turns each page a quarter turn itself and prints it on the printer's ordinary portrait
    # paper, so it never depends on the printer's own landscape setting. The top of the sheet
    # ends up along the left edge of the paper.
    $script:turn = ($PageWmm -gt $PageHmm)
    $paperWmm = $PageWmm; $paperHmm = $PageHmm
    if ($script:turn) { $paperWmm = $PageHmm; $paperHmm = $PageWmm }
    $wH = [int][Math]::Round($paperWmm / 25.4 * 100); $hH = [int][Math]::Round($paperHmm / 25.4 * 100)
    $paper = $pd.PrinterSettings.PaperSizes | Where-Object { [Math]::Abs($_.Width - $wH) -le 4 -and [Math]::Abs($_.Height - $hH) -le 4 } | Select-Object -First 1
    if (-not $paper) { $paper = New-Object System.Drawing.Printing.PaperSize('SSR', $wH, $hH) }
    $pd.DefaultPageSettings.PaperSize = $paper
    $pd.DefaultPageSettings.Landscape = $false
    $pd.DefaultPageSettings.Margins = New-Object System.Drawing.Printing.Margins(0, 0, 0, 0)
    # Pages are cut from the picture in the page's own shape (landscape pages: 297 x 210)
    $script:sliceH = [int][Math]::Floor($script:img.Width * $PageHmm / $PageWmm)
    # A sliver left over from rounding (under 3% of a page) is not a page of its own
    $script:pages = [int][Math]::Max(1, [Math]::Ceiling(($script:img.Height - 0.03 * $script:sliceH) / $script:sliceH))
    $script:pageNo = 0
    $pd.add_PrintPage({
      param($sender, $e)
      $g = $e.Graphics
      $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
      $g.TranslateTransform(-$e.PageSettings.HardMarginX, -$e.PageSettings.HardMarginY)
      $top = $script:pageNo * $script:sliceH
      $h = [Math]::Min($script:sliceH, $script:img.Height - $top)
      $src = New-Object System.Drawing.RectangleF(0, $top, $script:img.Width, $h)
      if ($script:turn) {
        # This page on its own, turned a quarter turn, then fitted to the paper's width
        $piece = New-Object System.Drawing.Bitmap($script:img.Width, [int]$h)
        try {
          $pg = [System.Drawing.Graphics]::FromImage($piece)
          $pg.Clear([System.Drawing.Color]::White)
          $pg.DrawImage($script:img, (New-Object System.Drawing.RectangleF(0, 0, $script:img.Width, $h)), $src, [System.Drawing.GraphicsUnit]::Pixel)
          $pg.Dispose()
          $piece.RotateFlip([System.Drawing.RotateFlipType]::Rotate270FlipNone)
          $dest = New-Object System.Drawing.RectangleF(0, 0, $e.PageBounds.Width, ($e.PageBounds.Width * $piece.Height / $piece.Width))
          $g.DrawImage($piece, $dest)
        } finally { $piece.Dispose() }
      } else {
        $dest = New-Object System.Drawing.RectangleF(0, 0, $e.PageBounds.Width, ($e.PageBounds.Width * $h / $script:img.Width))
        $g.DrawImage($script:img, $dest, $src, [System.Drawing.GraphicsUnit]::Pixel)
      }
      $script:pageNo++
      $e.HasMorePages = ($script:pageNo -lt $script:pages)
    })
    $pd.Print()
    return $null
  } catch { return ('Printing failed: ' + $_.Exception.Message) } finally { $script:img.Dispose() }
}

# Tags: each picture on its own label, with the printer's own Windows settings (its label
# size from Printing preferences). The picture is fitted onto the label. Returns null or the problem.
function Send-Labels([string]$Printer, $Files, [string]$DocName) {
  $script:labels = @($Files)
  $script:labelNo = 0
  try {
    $pd = New-Object System.Drawing.Printing.PrintDocument
    $pd.PrinterSettings.PrinterName = $Printer
    if (-not $pd.PrinterSettings.IsValid) { return "The printer '$Printer' is not installed on this PC." }
    $pd.DocumentName = $DocName
    if ($env:SSR_TEST_PRINT_DIR) { $pd.PrinterSettings.PrintToFile = $true; $pd.PrinterSettings.PrintFileName = (Join-Path $env:SSR_TEST_PRINT_DIR (($DocName -replace '[^A-Za-z0-9-]', '_') + '.pdf')) }
    $pd.add_PrintPage({
      param($sender, $e)
      $img = [System.Drawing.Image]::FromFile($script:labels[$script:labelNo])
      try {
        $g = $e.Graphics
        $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
        $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::Half
        $g.TranslateTransform(-$e.PageSettings.HardMarginX, -$e.PageSettings.HardMarginY)
        $pw = [double]$e.PageBounds.Width; $ph = [double]$e.PageBounds.Height
        $k = [Math]::Min($pw / $img.Width, $ph / $img.Height)
        $g.DrawImage($img, (New-Object System.Drawing.RectangleF(0, 0, ($img.Width * $k), ($img.Height * $k))))
      } finally { $img.Dispose() }
      $script:labelNo++
      $e.HasMorePages = ($script:labelNo -lt $script:labels.Count)
    })
    $pd.Print()
    return $null
  } catch { return ('Printing failed: ' + $_.Exception.Message) }
}

# The Windows printer a job goes to: the one it was sent to (older setups: by kind)
function Printer-For($job, [string]$kind) {
  if ($job.printerName) { return [string]$job.printerName }
  $list = @($cfg.printers | Where-Object { $_ -and $_.kind -eq $kind })
  if ($list.Count) { return [string]$list[0].name }
  if ($kind -eq 'TAGS') { return [string]$cfg.printer }
  if ($kind -eq 'BILL') { return [string]$cfg.billPrinter }
  return [string]$cfg.receiptPrinter
}

# One job, start to end: waits for the printer, prints, waits until Windows really printed it, reports.
function Run-Job($job) {
  $kind = if ($job.kind) { [string]$job.kind } else { 'TAGS' }
  $copies = [Math]::Max(1, [int]$job.copies)
  $printer = Printer-For $job $kind
  $label = [string]$job.label
  if (-not $printer) {
    $what = if ($kind -eq 'BILL') { 'bill' } elseif ($kind -eq 'RECEIPT') { 'receipt' } else { 'tag' }
    Report $job.id $false ('This PC has no ' + $what + ' printer. Set it up again to choose one.'); return
  }
  $ready = Wait-PrinterReady $printer $job.id
  if ($ready -eq 'MISSING') { Report $job.id $false ("The printer '" + $printer + "' is not installed on this PC."); Log ("FAILED " + $label + ": printer missing"); return }
  if ($ready -eq 'CANCELLED' -or $ready -eq 'GONE') { Log ("Cancelled " + $label); return }

  $files = @(); $png = $null
  $profile = 'edge-' + (($printer -replace '[^A-Za-z0-9]', '_'))
  try {
    $doc = $null
    try { $doc = [string]$job.commands | ConvertFrom-Json } catch {}
    # Receipts with printer text go through QZ Tray too (dark, sharp, cut after the last line).
    # If QZ Tray is not set up on this PC, the receipt prints as a picture like before.
    $qzReceipt = ($kind -eq 'RECEIPT' -and $doc -and $doc.escpos)
    if ($qzReceipt) {
      try { [void](Ensure-QzFiles) } catch { Log ('Receipt prints as a picture: ' + $_.Exception.Message); $qzReceipt = $false }
    }
    if (($kind -eq 'TAGS' -and $doc -and $doc.tspl) -or $qzReceipt) {
      $what = if ($qzReceipt) { 'receipt' } else { 'tags' }
      for ($c = 0; $c -lt $copies; $c++) {
        $docName = 'SSR ' + $what + ': ' + $label + ' [' + ([string]$job.id).Substring(0, 8) + '-' + $c + ']'
        $lastNote = $null
        while ($true) {
          try {
            # The receipt as designed (picture at the printer's dot size); older jobs: printer text
            if ($qzReceipt -and $doc.raster) { Send-ViaQz $printer ([string]$doc.raster) $docName $profile -Raster }
            elseif ($qzReceipt) { Send-ViaQz $printer ([string]$doc.escpos) $docName $profile ([string]$doc.logo) -Receipt }
            else { Send-ViaQz $printer ([string]$doc.tspl) $docName $profile }
            break
          }
          catch {
            $msg = $_.Exception.Message
            # QZ Tray closed or not started yet: wait for it (the sender sees why), like a printer that is off
            if ($msg -match 'establish|connect|websocket|not running|Connection') {
              $note = 'QZ Tray is not running on the print-station PC - waiting. Start QZ Tray there.'
              $st = Progress $job.id $note
              if ($st -eq 'CANCELLED' -or $st -eq 'GONE') { Log ("Cancelled " + $label); return }
              if ($note -ne $lastNote) { Log ("Waiting for QZ Tray: " + $msg); $lastNote = $note }
              Start-Sleep -Seconds 3
              continue
            }
            throw
          }
        }
        if ($lastNote) { Progress $job.id '' | Out-Null }
        $done = Wait-Spooled $printer $docName $job.id
        if ($done -eq 'CANCELLED') { Log ("Cancelled " + $label); return }
      }
      Report $job.id $true $null
      Log ("Printed " + $label + " on " + $printer + " (QZ Tray)")
      return
    }
    if ($kind -eq 'TAGS') {
      if ($doc -and $doc.images) {
        $i = 0
        foreach ($b64 in @($doc.images)) {
          $f = Join-Path $work ('job-' + $job.id + '-' + $i + '.png'); $i++
          [System.IO.File]::WriteAllBytes($f, [Convert]::FromBase64String([string]$b64))
          $files += $f
        }
      } elseif ($doc -and $doc.html) {
        $files += (Draw-Page $doc ('job-' + $job.id) $profile)
      } else {
        Report $job.id $false 'This tag job is from an older version of the website. Send the tags again.'; return
      }
    } else {
      if (-not ($doc -and $doc.html)) { Report $job.id $false 'Nothing to print in this job.'; return }
      $png = Draw-Page $doc ('job-' + $job.id) $profile
    }
    for ($c = 0; $c -lt $copies; $c++) {
      $docName = 'SSR ' + $kind.ToLower() + ': ' + $label + ' [' + ([string]$job.id).Substring(0, 8) + '-' + $c + ']'
      if ($kind -eq 'TAGS') { $problem = Send-Labels $printer $files $docName }
      else { $problem = Send-ImagePages $printer $png ([double]$doc.pageWmm) ([double]$doc.pageHmm) $docName }
      if ($problem) { Report $job.id $false $problem; Log ("FAILED " + $label + ": " + $problem); return }
      $done = Wait-Spooled $printer $docName $job.id
      if ($done -eq 'CANCELLED') { Log ("Cancelled " + $label); return }
    }
    Report $job.id $true $null
    Log ("Printed " + $label + " on " + $printer)
  } catch {
    Report $job.id $false $_.Exception.Message
    Log ("FAILED " + $label + ": " + $_.Exception.Message)
  } finally {
    foreach ($f in $files) { Remove-Item -Force -ErrorAction SilentlyContinue $f }
    if ($png) { Remove-Item -Force -ErrorAction SilentlyContinue $png }
    Remove-Item -Force -ErrorAction SilentlyContinue (Join-Path $work ('job-' + $job.id + '.html'))
  }
}
'@
. ([scriptblock]::Create($Lib))

if (-not $cfg.key -or -not $cfg.supabaseUrl) { Log 'Settings missing. Run the setup again.'; exit 1 }
try {
  $mine = (Join-Path $dir 'edge-')
  Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" -ErrorAction Stop | Where-Object { $_.CommandLine -and $_.CommandLine.Contains($mine) } |
    ForEach-Object { try { Invoke-CimMethod -InputObject $_ -MethodName Terminate | Out-Null } catch {} }
} catch {}
Log ("Started. Station: " + $cfg.stationName + " / printers: " + (@($cfg.printers | ForEach-Object { $_.kind + '=' + $_.name }) -join ', '))

# Each printer has its own worker, always ready (the print code is loaded once and the
# printer driver is warm): a job starts at once, and one printer waiting (switched off)
# never holds up another.
$inProgress = New-Object 'System.Collections.Concurrent.ConcurrentDictionary[string,string]'
$workers = @{}
function Get-Worker([string]$printer) {
  if ($workers.ContainsKey($printer)) { return $workers[$printer] }
  $queue = New-Object 'System.Collections.Concurrent.BlockingCollection[object]'
  $rs = [runspacefactory]::CreateRunspace()
  $rs.ApartmentState = 'STA'
  $rs.Open()
  foreach ($n in @('cfg', 'dir', 'work', 'logFile', 'inProgress')) { $rs.SessionStateProxy.SetVariable($n, (Get-Variable -Name $n -ValueOnly)) }
  $rs.SessionStateProxy.SetVariable('queue', $queue)
  $rs.SessionStateProxy.SetVariable('printerName', $printer)
  $ps = [powershell]::Create()
  $ps.Runspace = $rs
  [void]$ps.AddScript("Add-Type -AssemblyName System.Drawing`n" + $Lib + @'

# Warm up: the printer driver is loaded before the first job comes
try { $warm = New-Object System.Drawing.Printing.PrintDocument; $warm.PrinterSettings.PrinterName = $printerName; [void]$warm.PrinterSettings.IsValid; [void](Get-PrinterState $printerName) } catch {}
$kinds = @($cfg.printers | Where-Object { $_ -and $_.name -eq $printerName } | ForEach-Object { [string]$_.kind })
if ($kinds -contains 'BILL' -or $kinds -contains 'RECEIPT' -or $kinds -contains 'TAGS') { try { Cdp-Start ('edge-' + ($printerName -replace '[^A-Za-z0-9]', '_')) } catch { Log ('Edge could not be kept open: ' + $_.Exception.Message) } }
foreach ($j in $queue.GetConsumingEnumerable()) {
  try { Run-Job $j } catch { Log ("Job error (" + [string]$j.label + "): " + $_.Exception.Message) }
  $gone = $null; [void]$inProgress.TryRemove([string]$j.id, [ref]$gone)
}
'@)
  $w = @{ ps = $ps; queue = $queue; handle = $ps.BeginInvoke() }
  $workers[$printer] = $w
  return $w
}
function Start-PrintJob($job) {
  $kind = if ($job.kind) { [string]$job.kind } else { 'TAGS' }
  $printer = Printer-For $job $kind
  [void]$inProgress.TryAdd([string]$job.id, [string]$printer)
  $w = Get-Worker ([string]$printer)
  if ($w.handle.IsCompleted) {  # a worker that stopped is started again
    try { $w.ps.Dispose() } catch {}
    $workers.Remove([string]$printer)
    $w = Get-Worker ([string]$printer)
  }
  $w.queue.Add($job)
}
# The printers of this PC are ready from the start
foreach ($pr in @($cfg.printers | Where-Object { $_ -and $_.name })) { [void](Get-Worker ([string]$pr.name)) }

# A newer program on the website: take it and start again (only when nothing is printing)
function Update-Self {
  if (-not $cfg.site) { return }
  try {
    $resp = Invoke-WebRequest -UseBasicParsing -Uri ($cfg.site.TrimEnd('/') + '/print-station/station.ps1?t=' + [DateTime]::UtcNow.Ticks) -TimeoutSec 30
    $new = [System.Text.Encoding]::UTF8.GetString($resp.RawContentStream.ToArray())
    if ($new -notmatch '# SSR Print Station' -or $new.Length -lt 3000) { return }
    $self = Join-Path $dir 'station.ps1'
    $old = [System.IO.File]::ReadAllText($self)
    if ($new.Replace("`r`n", "`n").Trim() -eq $old.Replace("`r`n", "`n").Trim()) { return }
    [System.IO.File]::WriteAllText($self, $new, (New-Object System.Text.UTF8Encoding($true)))
    Log 'A newer version came from the website. Starting it.'
    $mutex.ReleaseMutex(); $mutex.Dispose()
    # Restart through the Scheduled Task when there is one (nothing hidden is launched by us);
    # older installs with no task are restarted directly.
    $hasTask = $false
    try { $hasTask = [bool](Get-ScheduledTask -TaskName 'SSR Print Station' -ErrorAction SilentlyContinue) } catch {}
    if ($hasTask) {
      try { Start-ScheduledTask -TaskName 'SSR Print Station' -ErrorAction Stop }
      catch { Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', ('"' + $self + '"')) -WindowStyle Hidden }
    } else {
      Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', ('"' + $self + '"')) -WindowStyle Hidden
    }
    exit 0
  } catch { }
}

$failures = 0
$legacy = $false
$nextUpdate = (Get-Date).AddMinutes(1)
while ($true) {
  $wait = 0
  try {
    if ($legacy) { $r = Rpc 'ssr_print_station_poll' @{ p_key = $cfg.key } 30 }
    else { $r = Rpc 'ssr_print_station_poll' @{ p_key = $cfg.key; p_states = @(Get-PrinterStates) } 30 }
    $failures = 0
    if (-not $r.ok) {
      if ($r.code -eq 'REVOKED') {
        Log 'This print station was removed or set up again elsewhere. Stopping.'
        try { Unregister-ScheduledTask -TaskName 'SSR Print Station' -Confirm:$false -ErrorAction SilentlyContinue } catch {}
        try { & schtasks.exe /delete /tn 'SSR Print Station' /f 2>$null | Out-Null } catch {}
        Remove-Item -Force -ErrorAction SilentlyContinue (Join-Path ([Environment]::GetFolderPath('Startup')) 'SSR Print Station.vbs')
        exit 0
      }
      $wait = 2
    } else {
      foreach ($job in @($r.jobs)) {
        if (-not $job -or $inProgress.ContainsKey([string]$job.id)) { continue }
        Start-PrintJob $job
      }
      if ($legacy) { $wait = 2 }  # the database waits for work itself after its update (migration 11)
    }
  } catch {
    $msg = $_.Exception.Message
    # The database is not updated yet (migration 11): ask the old way
    if (-not $legacy -and $msg -match '404|PGRST202|Could not find') { $legacy = $true; Log 'Database not updated yet: asking every 2 seconds.'; continue }
    $failures++
    if ($failures -eq 1 -or $failures % 30 -eq 0) { Log ("No connection: " + $msg) }
    $wait = [Math]::Min(30, 3 * $failures)
  }
  if ($inProgress.Count -eq 0 -and (Get-Date) -gt $nextUpdate) { $nextUpdate = (Get-Date).AddMinutes(10); Update-Self }
  if ($wait -gt 0) { Start-Sleep -Seconds $wait } else { Start-Sleep -Milliseconds 50 }
}
