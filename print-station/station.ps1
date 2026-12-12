# SSR Print Station - the background print program (hidden, starts with Windows)
# Every 2 seconds it asks the cloud for what was sent to this station and prints it with
# no print window. Tags come as one picture per tag and print with the tag printer's own
# Windows settings (label size, darkness, speed: Printers -> Printing preferences).
# Bills and receipts are drawn as a sharp picture by Microsoft Edge (hidden) and printed.
# Then it says "printed" or "failed". It uses a printer key that can do nothing else.
# If the super admin removes this station, the program stops and removes itself from Startup.

$ErrorActionPreference = 'Continue'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$logFile = Join-Path $dir 'station.log'

function Log($text) {
  try {
    if ((Test-Path $logFile) -and (Get-Item $logFile).Length -gt 1MB) { Move-Item -Force $logFile ($logFile + '.old') }
    Add-Content -Path $logFile -Value ((Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '  ' + $text)
  } catch {}
}

# Only one copy runs at a time
$mutex = New-Object System.Threading.Mutex($false, 'Local\SSRPrintStation')
if (-not $mutex.WaitOne(0)) { exit }

$cfg = Get-Content -Raw -Path (Join-Path $dir 'config.json') | ConvertFrom-Json
if (-not $cfg.key -or -not $cfg.supabaseUrl) { Log 'Settings missing. Run the setup again.'; exit 1 }
$work = Join-Path $dir 'work'
New-Item -ItemType Directory -Force -Path $work | Out-Null
Add-Type -AssemblyName System.Drawing

# ---- Bills and receipts: the page is drawn by Microsoft Edge (hidden), then printed ----
function Find-Edge {
  foreach ($p in @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe", "$env:LOCALAPPDATA\Microsoft\Edge\Application\msedge.exe")) {
    if ($p -and (Test-Path $p)) { return $p }
  }
  try { $p = (Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\msedge.exe' -ErrorAction Stop).'(default)'; if ($p -and (Test-Path $p)) { return $p } } catch {}
  return $null
}

# Returns the picture's path, or throws with the problem
function Render-Page($doc, [string]$name) {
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
    ('--user-data-dir="' + (Join-Path $dir 'edge') + '"'), "--force-device-scale-factor=$scale", "--window-size=$w,$h", '--virtual-time-budget=5000',
    ('--screenshot="' + $png + '"'), ('"file:///' + ($html -replace '\\', '/') + '"'))
  $p = Start-Process -FilePath $edge -ArgumentList $edgeArgs -PassThru -WindowStyle Hidden
  if (-not $p.WaitForExit(90000)) { try { $p.Kill() } catch {}; throw 'Drawing the page took too long.' }
  if (-not (Test-Path $png)) { throw 'Microsoft Edge could not draw the page.' }
  return $png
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
    $wH = [int][Math]::Round($PageWmm / 25.4 * 100); $hH = [int][Math]::Round($PageHmm / 25.4 * 100)
    $paper = $pd.PrinterSettings.PaperSizes | Where-Object { [Math]::Abs($_.Width - $wH) -le 4 -and [Math]::Abs($_.Height - $hH) -le 4 } | Select-Object -First 1
    if (-not $paper) { $paper = New-Object System.Drawing.Printing.PaperSize('SSR', $wH, $hH) }
    $pd.DefaultPageSettings.PaperSize = $paper
    $pd.DefaultPageSettings.Margins = New-Object System.Drawing.Printing.Margins(0, 0, 0, 0)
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
      $dest = New-Object System.Drawing.RectangleF(0, 0, $e.PageBounds.Width, ($e.PageBounds.Width * $h / $script:img.Width))
      $src = New-Object System.Drawing.RectangleF(0, $top, $script:img.Width, $h)
      $g.DrawImage($script:img, $dest, $src, [System.Drawing.GraphicsUnit]::Pixel)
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

# One job: returns null when printed, else the problem
function Print-Job($job) {
  $kind = if ($job.kind) { [string]$job.kind } else { 'TAGS' }
  $copies = [Math]::Max(1, [int]$job.copies)
  $printer = Printer-For $job $kind
  if (-not $printer) { return ('This PC has no ' + $(if ($kind -eq 'BILL') { 'bill' } elseif ($kind -eq 'RECEIPT') { 'receipt' } else { 'tag' }) + ' printer. Set it up again to choose one.') }
  if ($kind -eq 'TAGS') {
    $files = @()
    try {
      $doc = $null
      try { $doc = [string]$job.commands | ConvertFrom-Json } catch {}
      if ($doc -and $doc.images) {
        $i = 0
        foreach ($b64 in @($doc.images)) {
          $f = Join-Path $work ('job-' + $job.id + '-' + $i + '.png'); $i++
          [System.IO.File]::WriteAllBytes($f, [Convert]::FromBase64String([string]$b64))
          $files += $f
        }
      } elseif ($doc -and $doc.html) {
        $files += (Render-Page $doc ('job-' + $job.id))
      } else {
        return 'This tag job is from an older version of the website. Send the tags again.'
      }
      for ($c = 0; $c -lt $copies; $c++) {
        $problem = Send-Labels $printer $files ('SSR tags: ' + [string]$job.label)
        if ($problem) { return $problem }
      }
      return $null
    } catch {
      return $_.Exception.Message
    } finally {
      foreach ($f in $files) { Remove-Item -Force -ErrorAction SilentlyContinue $f }
      Remove-Item -Force -ErrorAction SilentlyContinue (Join-Path $work ('job-' + $job.id + '.html'))
    }
  }
  $png = $null
  try {
    $doc = [string]$job.commands | ConvertFrom-Json
    $png = Render-Page $doc ('job-' + $job.id)
    for ($c = 0; $c -lt $copies; $c++) {
      $problem = Send-ImagePages $printer $png ([double]$doc.pageWmm) ([double]$doc.pageHmm) ('SSR ' + $kind.ToLower() + ': ' + [string]$job.label)
      if ($problem) { return $problem }
    }
    return $null
  } catch {
    return $_.Exception.Message
  } finally {
    Remove-Item -Force -ErrorAction SilentlyContinue (Join-Path $work ('job-' + $job.id + '.html'))
    if ($png) { Remove-Item -Force -ErrorAction SilentlyContinue $png }
  }
}

$headers = @{ apikey = $cfg.anonKey; Authorization = ('Bearer ' + $cfg.anonKey) }
$base = $cfg.supabaseUrl.TrimEnd('/') + '/rest/v1/rpc/'
Log ("Started. Station: " + $cfg.stationName + " / printers: " + (@($cfg.printers | ForEach-Object { $_.kind + '=' + $_.name }) -join ', '))

function Report($jobId, [bool]$ok, $problem) {
  $body = @{ p_key = $cfg.key; p_job = $jobId; p_ok = $ok; p_error = $problem } | ConvertTo-Json
  for ($try = 0; $try -lt 5; $try++) {
    try { Invoke-RestMethod -Method Post -Uri ($base + 'ssr_print_station_report') -Headers $headers -ContentType 'application/json' -Body $body -TimeoutSec 20 | Out-Null; return }
    catch { Start-Sleep -Seconds 3 }
  }
  Log "Could not report job $jobId"
}

$failures = 0
while ($true) {
  $wait = 2
  try {
    # Read the answer as UTF-8 ourselves (₹, Hindi names...), whatever the server says
    $resp = Invoke-WebRequest -UseBasicParsing -Method Post -Uri ($base + 'ssr_print_station_poll') -Headers $headers -ContentType 'application/json' -Body (@{ p_key = $cfg.key } | ConvertTo-Json) -TimeoutSec 60
    $r = [System.Text.Encoding]::UTF8.GetString($resp.RawContentStream.ToArray()) | ConvertFrom-Json
    $failures = 0
    if (-not $r.ok) {
      if ($r.code -eq 'REVOKED') {
        Log 'This print station was removed or set up again elsewhere. Stopping.'
        Remove-Item -Force -ErrorAction SilentlyContinue (Join-Path ([Environment]::GetFolderPath('Startup')) 'SSR Print Station.vbs')
        exit 0
      }
    } else {
      if (@($r.jobs | Where-Object { $_ }).Count) { $wait = 0 }  # more may be waiting: ask again at once
      foreach ($job in @($r.jobs)) {
        if (-not $job) { continue }
        $problem = Print-Job $job
        if ($problem) { Log ("FAILED " + $job.label + ": " + $problem); Report $job.id $false $problem }
        else { Log ("Printed " + $job.label); Report $job.id $true $null }
      }
    }
  } catch {
    $failures++
    if ($failures -eq 1 -or $failures % 30 -eq 0) { Log ("No connection: " + $_.Exception.Message) }
    $wait = [Math]::Min(30, 3 * $failures)
  }
  Start-Sleep -Seconds $wait
}
