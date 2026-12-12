# SSR Print Station - setup (runs once on the PC that has the printers)
# Started by SSR-Print-Station-Setup.cmd, which Settings -> Print stations gives you.
# It asks which printers to use (tags, bills, receipts), pairs this PC with the website using the one-time code,
# and makes the small print program start with Windows (hidden, no window).
# Nothing is installed system-wide and no administrator rights are needed.
param([string]$Site, [string]$Code)

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

function Say($text, $color = 'Gray') { Write-Host "  $text" -ForegroundColor $color }

Write-Host ''
Say 'SSR Print Station setup' 'Cyan'
Say "Website: $Site"
Write-Host ''

if (-not $Site -or -not $Code) { Say 'Open the setup link from Settings -> Print stations again.' 'Red'; exit 1 }

# 1. Which printers: tags, bills (A4) and receipts (thermal roll). Any can be "none".
$printers = @()
try { $printers = @(Get-Printer | Select-Object -ExpandProperty Name) } catch {
  try { $printers = @(Get-CimInstance Win32_Printer | Select-Object -ExpandProperty Name) } catch {}
}
if ($printers.Count -eq 0) { Say 'No printers found on this PC. Install the printers first, then run this again.' 'Red'; exit 1 }

function Find-Suggestion([string]$like, [string]$notLike) {
  for ($i = 0; $i -lt $printers.Count; $i++) {
    if ($printers[$i] -match $like -and (-not $notLike -or $printers[$i] -notmatch $notLike)) { return $i }
  }
  return -1
}
function Choose-Printer([string]$what, [int]$suggest) {
  Write-Host ''
  Say ("Which printer prints " + $what + "?") 'Cyan'
  Say '  0. None (this PC does not print these)' 'White'
  for ($i = 0; $i -lt $printers.Count; $i++) {
    $mark = if ($i -eq $suggest) { '  <- suggested' } else { '' }
    Say ("  {0}. {1}{2}" -f ($i + 1), $printers[$i], $mark) 'White'
  }
  $def = $suggest + 1
  $answer = Read-Host ("  Type a number and press Enter (just Enter = {0})" -f $def)
  $n = $def
  if ($answer -match '^\s*\d+\s*$') { $n = [int]$answer }
  if ($n -le 0 -or $n -gt $printers.Count) { Say '  -> none' 'DarkGray'; return '' }
  Say ('  -> ' + $printers[$n - 1]) 'Green'
  return $printers[$n - 1]
}
$office = 'PDF|OneNote|Fax|XPS|Send To'
$tagPrinter = Choose-Printer 'TAGS (TSC tag printer)' (Find-Suggestion 'TSC|TTP|TE2|TA2|TX2|label|barcode' '')
$billPrinter = Choose-Printer 'BILLS (A4 paper)' (Find-Suggestion '.' ('TSC|TTP|TE2|TA2|TX2|label|barcode|thermal|POS|receipt|TM-|80mm|58mm|' + $office))
$receiptPrinter = Choose-Printer 'RECEIPTS (thermal roll, 80 or 58 mm)' (Find-Suggestion 'POS|receipt|TM-T|TM-m|80mm|58mm|thermal|RP3|RP8' 'TSC|TTP|TE2|TA2')
if (-not $tagPrinter -and -not $billPrinter -and -not $receiptPrinter) { Say 'No printer chosen. Run the setup again and choose at least one.' 'Red'; exit 1 }
Write-Host ''

# 2. Pair with the website (the code works once, for 15 minutes)
Say 'Pairing with the website...'
$body = @{ action = 'PAIR'; code = $Code; printerName = $tagPrinter; billPrinterName = $billPrinter; receiptPrinterName = $receiptPrinter; computerName = $env:COMPUTERNAME } | ConvertTo-Json
try {
  $pair = Invoke-RestMethod -Method Post -Uri ($Site + '/api/auth/print-station') -ContentType 'application/json' -Body $body -TimeoutSec 30
} catch {
  $msg = $_.Exception.Message
  try { $msg = ($_.ErrorDetails.Message | ConvertFrom-Json).error } catch {}
  Say "Could not pair: $msg" 'Red'
  exit 1
}
if (-not $pair.ok -or -not $pair.key) { Say 'Could not pair. Make a new code in Settings -> Print stations and try again.' 'Red'; exit 1 }
Say ("Paired as print station: " + $pair.stationName) 'Green'

# 3. The program and its settings, in this user's own folder
$dir = Join-Path $env:LOCALAPPDATA 'SSRPrintStation'
New-Item -ItemType Directory -Force -Path $dir | Out-Null

# An older copy that is still running stops first
try {
  Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" |
    Where-Object { $_.CommandLine -like '*SSRPrintStation*station.ps1*' } |
    ForEach-Object { Invoke-CimMethod -InputObject $_ -MethodName Terminate | Out-Null }
} catch {}

Invoke-WebRequest -UseBasicParsing -Uri ($Site + '/print-station/station.ps1') -OutFile (Join-Path $dir 'station.ps1')
$config = [ordered]@{
  site = $Site
  stationId = $pair.stationId
  stationName = $pair.stationName
  printer = $tagPrinter
  billPrinter = $billPrinter
  receiptPrinter = $receiptPrinter
  supabaseUrl = $pair.supabaseUrl
  anonKey = $pair.anonKey
  key = $pair.key
}
$config | ConvertTo-Json | Set-Content -Path (Join-Path $dir 'config.json') -Encoding UTF8

# 4. Start with Windows, hidden (a small file in this user's Startup folder)
$station = Join-Path $dir 'station.ps1'
$vbs = Join-Path $dir 'start-hidden.vbs'
$cmdLine = 'powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File ""' + $station + '""'
@(
  'Set sh = CreateObject("WScript.Shell")',
  ('sh.Run "' + $cmdLine + '", 0, False')
) | Set-Content -Path $vbs -Encoding ASCII
$startup = [Environment]::GetFolderPath('Startup')
Copy-Item -Force $vbs (Join-Path $startup 'SSR Print Station.vbs')

# 5. Start it now
Start-Process -FilePath 'wscript.exe' -ArgumentList ('"' + $vbs + '"') | Out-Null

Write-Host ''
Say 'Done. This PC now prints what other computers send to it.' 'Green'
Say 'It runs hidden and starts by itself when Windows starts.'
Say 'Check it: Settings -> Print stations -> Test print. It should show Online.'
Say ("Log file: " + (Join-Path $dir 'station.log'))
Write-Host ''
