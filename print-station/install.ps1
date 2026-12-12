# SSR Print Station - setup (runs once on the PC that has the tag printer)
# Started by SSR-Print-Station-Setup.cmd, which Settings -> Print stations gives you.
# It asks which printer to use, pairs this PC with the website using the one-time code,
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

# 1. Which printer
$printers = @()
try { $printers = @(Get-Printer | Select-Object -ExpandProperty Name) } catch {
  try { $printers = @(Get-CimInstance Win32_Printer | Select-Object -ExpandProperty Name) } catch {}
}
if ($printers.Count -eq 0) { Say 'No printers found on this PC. Install the tag printer first, then run this again.' 'Red'; exit 1 }

$suggest = 0
for ($i = 0; $i -lt $printers.Count; $i++) {
  if ($printers[$i] -match 'TSC|TTP|TE2|TA2|TX2|thermal|barcode|label') { $suggest = $i; break }
}
Say 'Printers on this PC:'
for ($i = 0; $i -lt $printers.Count; $i++) {
  $mark = if ($i -eq $suggest) { '  <- suggested' } else { '' }
  Say ("  {0}. {1}{2}" -f ($i + 1), $printers[$i], $mark) 'White'
}
Write-Host ''
$answer = Read-Host ("  Type the number of the TAG printer and press Enter (just Enter = {0})" -f ($suggest + 1))
$pick = $suggest
if ($answer -match '^\s*\d+\s*$') {
  $n = [int]$answer - 1
  if ($n -ge 0 -and $n -lt $printers.Count) { $pick = $n }
}
$printer = $printers[$pick]
Say "Tag printer: $printer" 'Green'
Write-Host ''

# 2. Pair with the website (the code works once, for 15 minutes)
Say 'Pairing with the website...'
$body = @{ action = 'PAIR'; code = $Code; printerName = $printer; computerName = $env:COMPUTERNAME } | ConvertTo-Json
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
  printer = $printer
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
Say 'Done. This PC now prints tags sent from other computers.' 'Green'
Say 'It runs hidden and starts by itself when Windows starts.'
Say 'Check it: Settings -> Print stations -> Test print. It should show Online.'
Say ("Log file: " + (Join-Path $dir 'station.log'))
Write-Host ''
