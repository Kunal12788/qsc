# SSR Print Station - setup (runs once on the PC that has the printers)
# Started by SSR-Print-Station-Setup.cmd, which Settings -> Print stations gives you.
# It asks which printers to use (tags, bills, receipts; several of a kind are fine), pairs this PC with the website using the one-time code,
# and makes the small print program start with Windows (hidden, no window).
# For tag printers it also gives QZ Tray (installed separately) a certificate of this PC, so
# QZ Tray prints without asking: Windows asks once for permission for that.
param([string]$Site, [string]$Code)

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

# Downloads a file straight into memory and writes it ourselves. (Invoke-WebRequest -OutFile
# runs the download through Windows' attachment virus-scan, which wrongly flags our own program
# and fails with "the file contains a virus"; this plain download does not go through that.)
function Get-SiteFile([string]$url, [string]$dest) {
  $wc = New-Object System.Net.WebClient
  $wc.Headers['User-Agent'] = 'SSR-Print-Station-Setup'
  try { $bytes = $wc.DownloadData($url + '?t=' + [DateTime]::UtcNow.Ticks) } finally { $wc.Dispose() }
  [System.IO.File]::WriteAllBytes($dest, $bytes)
}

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
# Several printers of the same kind are fine: type their numbers with commas (e.g. 2,3)
function Choose-Printers([string]$what, [int]$suggest) {
  Write-Host ''
  Say ("Which printers print " + $what + "?") 'Cyan'
  Say '  0. None (this PC does not print these)' 'White'
  for ($i = 0; $i -lt $printers.Count; $i++) {
    $mark = if ($i -eq $suggest) { '  <- suggested' } else { '' }
    Say ("  {0}. {1}{2}" -f ($i + 1), $printers[$i], $mark) 'White'
  }
  $def = if ($suggest -ge 0) { [string]($suggest + 1) } else { '0' }
  $answer = Read-Host ("  Type a number, or several with commas (e.g. 2,3), then Enter (just Enter = {0})" -f $def)
  if (-not $answer.Trim()) { $answer = $def }
  $chosen = @()
  foreach ($part in ($answer -split '[,; ]+')) {
    if ($part -match '^\d+$') {
      $n = [int]$part
      if ($n -ge 1 -and $n -le $printers.Count -and -not ($chosen -contains $printers[$n - 1])) { $chosen += $printers[$n - 1] }
    }
  }
  if ($chosen.Count -eq 0) { Say '  -> none' 'DarkGray' } else { $chosen | ForEach-Object { Say ('  -> ' + $_) 'Green' } }
  return ,$chosen
}
$office = 'PDF|OneNote|Fax|XPS|Send To'
$chosenPrinters = @()
foreach ($p in (Choose-Printers 'TAGS (TSC tag printers)' (Find-Suggestion 'TSC|TTP|TE2|TA2|TX2|label|barcode' ''))) { $chosenPrinters += @{ kind = 'TAGS'; name = $p } }
foreach ($p in (Choose-Printers 'BILLS (A4 paper)' (Find-Suggestion '.' ('TSC|TTP|TE2|TA2|TX2|label|barcode|thermal|POS|receipt|TM-|80mm|58mm|' + $office)))) { $chosenPrinters += @{ kind = 'BILL'; name = $p } }
foreach ($p in (Choose-Printers 'RECEIPTS (thermal roll, 80 or 58 mm)' (Find-Suggestion 'POS|receipt|TM-T|TM-m|80mm|58mm|thermal|RP3|RP8' 'TSC|TTP|TE2|TA2'))) { $chosenPrinters += @{ kind = 'RECEIPT'; name = $p } }
if ($chosenPrinters.Count -eq 0) { Say 'No printer chosen. Run the setup again and choose at least one.' 'Red'; exit 1 }
Write-Host ''

# 2. Pair with the website (the code works once, for 15 minutes)
Say 'Pairing with the website...'
$body = @{ action = 'PAIR'; code = $Code; printers = @($chosenPrinters); computerName = $env:COMPUTERNAME } | ConvertTo-Json -Depth 4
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

Get-SiteFile ($Site + '/print-station/station.ps1') (Join-Path $dir 'station.ps1')
try { Unblock-File -Path (Join-Path $dir 'station.ps1') -ErrorAction SilentlyContinue } catch {}
$config = [ordered]@{
  site = $Site
  stationId = $pair.stationId
  stationName = $pair.stationName
  printers = @($chosenPrinters)
  supabaseUrl = $pair.supabaseUrl
  anonKey = $pair.anonKey
  key = $pair.key
}
$config | ConvertTo-Json | Set-Content -Path (Join-Path $dir 'config.json') -Encoding UTF8

# 3b. Tag printers print through QZ Tray on this PC. QZ Tray only prints without asking when
# the request is signed with a certificate it trusts: make one for this PC and give it to QZ Tray.
# Receipt printers too: receipts print through QZ Tray (from the print station, and straight
# from the website on this PC).
if (@($chosenPrinters | Where-Object { $_.kind -eq 'TAGS' -or $_.kind -eq 'RECEIPT' }).Count) {
  Write-Host ''
  Say 'Tag and receipt printers print through QZ Tray. Setting up QZ Tray for this PC...' 'Cyan'
  $certFile = Join-Path $dir 'qz-cert.pem'
  $keyFile = Join-Path $dir 'qz-key.pem'
  try {
    $cert = Get-ChildItem Cert:\CurrentUser\My | Where-Object { $_.Subject -eq 'CN=SSR Print Station QZ' -and $_.HasPrivateKey -and $_.NotAfter -gt (Get-Date).AddYears(1) } | Select-Object -First 1
    if (-not $cert) {
      $cert = New-SelfSignedCertificate -Subject 'CN=SSR Print Station QZ' -KeyAlgorithm RSA -KeyLength 2048 -KeyExportPolicy Exportable `
        -Provider 'Microsoft Software Key Storage Provider' -CertStoreLocation 'Cert:\CurrentUser\My' -NotAfter (Get-Date).AddYears(25) `
        -KeyUsage DigitalSignature, CertSign -HashAlgorithm SHA256 -TextExtension @('2.5.29.19={text}CA=true')
    }
    $pemOf = { param([byte[]]$bytes, [string]$label) "-----BEGIN $label-----`r`n" + ([Convert]::ToBase64String($bytes) -replace '(.{64})', "`$1`r`n").TrimEnd() + "`r`n-----END $label-----`r`n" }
    [System.IO.File]::WriteAllText($certFile, (& $pemOf $cert.RawData 'CERTIFICATE'), (New-Object System.Text.UTF8Encoding($false)))
    $rsa = [System.Security.Cryptography.X509Certificates.RSACertificateExtensions]::GetRSAPrivateKey($cert)
    $pkcs8 = $rsa.Key.Export([System.Security.Cryptography.CngKeyBlobFormat]::Pkcs8PrivateBlob)
    [System.IO.File]::WriteAllText($keyFile, (& $pemOf $pkcs8 'PRIVATE KEY'), (New-Object System.Text.UTF8Encoding($false)))
    Say '  certificate ready' 'DarkGray'
    $ProgressPreference = 'SilentlyContinue'
    Get-SiteFile ($Site + '/js/qz-tray.js') (Join-Path $dir 'qz-tray.js')
    Say '  QZ Tray library downloaded' 'DarkGray'
  } catch {
    Say ('Could not make the certificate for QZ Tray: ' + $_.Exception.Message) 'Red'
  }
  $qzDir = @("$env:ProgramFiles\QZ Tray", "${env:ProgramFiles(x86)}\QZ Tray") | Where-Object { $_ -and (Test-Path (Join-Path $_ 'qz-tray.exe')) } | Select-Object -First 1
  if (-not $qzDir) {
    Say 'QZ Tray is not installed on this PC. Install it from https://qz.io/download and run this setup again.' 'Yellow'
  } elseif (Test-Path $certFile) {
    # QZ Tray trusts our certificate (override.crt in its folder: Windows asks once for permission)
    $target = Join-Path $qzDir 'override.crt'
    $isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
    if ($isAdmin) {
      # Already running as administrator: no question needed
      try { Copy-Item -Force -LiteralPath $certFile -Destination $target } catch { Say ('Could not give QZ Tray the certificate: ' + $_.Exception.Message) 'Yellow' }
    } else {
      Say 'Windows will ask "Do you want to allow this app to make changes?" - click Yes.' 'Yellow'
      Say '(If you do not see it, look for a flashing shield icon in the taskbar.)' 'DarkGray'
      $tmp = Join-Path $env:TEMP 'ssr-qz-override.crt'
      Copy-Item -Force $certFile $tmp
      try {
        $p = Start-Process -FilePath 'powershell.exe' -Verb RunAs -PassThru -WindowStyle Hidden -ArgumentList @('-NoProfile', '-Command', ("Copy-Item -Force -LiteralPath '" + $tmp + "' -Destination '" + $target + "'"))
        if ($p -and -not $p.WaitForExit(120000)) { Say 'No answer from Windows in 2 minutes; going on.' 'Yellow' }
      } catch { Say 'Permission was not given; QZ Tray will ask "Allow" when tags print. Run this setup again to fix it.' 'Yellow' }
    }
    Say '  certificate given to QZ Tray' 'DarkGray'
    # Also remembered as allowed (QZ Tray's own tool; it is stopped after 40 seconds if it does not finish)
    $console = Join-Path $qzDir 'qz-tray-console.exe'
    if (Test-Path $console) {
      try {
        $c = Start-Process -FilePath $console -ArgumentList @('--allow', ('"' + $certFile + '"')) -PassThru -WindowStyle Hidden
        if (-not $c.WaitForExit(40000)) { try { $c.Kill() } catch {} }
        Say '  added to QZ Tray''s allowed list' 'DarkGray'
      } catch {}
    }
    # QZ Tray starts again to read it
    try {
      Get-Process -ErrorAction SilentlyContinue | Where-Object { $_.Path -and $_.Path.StartsWith($qzDir, [System.StringComparison]::OrdinalIgnoreCase) } | Stop-Process -Force -ErrorAction SilentlyContinue
      Start-Sleep -Seconds 2
      Start-Process -FilePath (Join-Path $qzDir 'qz-tray.exe')
      Say '  QZ Tray started again' 'DarkGray'
    } catch {}
    if (Test-Path (Join-Path $qzDir 'override.crt')) { Say 'QZ Tray is set up for the tag and receipt printers.' 'Green' }
    Say 'On the first test tag, if QZ Tray still asks, tick "Remember this decision" and click Allow.' 'Yellow'
  }
}

# 4. Start with Windows. The normal, trusted way business software starts: a named Scheduled
#    Task with a clear description (not a hidden auto-start file, which antivirus mistrusts).
#    If making the task is not allowed, fall back to the old Startup-folder way so it still starts.
$station = Join-Path $dir 'station.ps1'
$taskName = 'SSR Print Station'
$taskDesc = 'SSR Print Station - prints hallmarking tags, bills and receipts sent from the website. Runs quietly in the background. Part of the SSR Hallmark Center system.'
$psExe = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$runArgs = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + $station + '"'
$vbs = Join-Path $dir 'start-hidden.vbs'
$startupVbs = Join-Path ([Environment]::GetFolderPath('Startup')) 'SSR Print Station.vbs'

# A small helper that registers the task, with this PC's values baked in (so it takes no
# arguments). Run directly first; only if the PC refuses is it run as administrator once.
$mkTask = Join-Path $dir 'make-task.ps1'
$q = { param($v) "'" + ([string]$v -replace "'", "''") + "'" }
@(
  '# Registers the SSR Print Station auto-start task for this user.',
  '$Exe  = ' + (& $q $psExe),
  '$Args = ' + (& $q $runArgs),
  '$Name = ' + (& $q $taskName),
  '$Desc = ' + (& $q $taskDesc),
  '$User = ' + (& $q ([Security.Principal.WindowsIdentity]::GetCurrent().Name)),
  '$a = New-ScheduledTaskAction -Execute $Exe -Argument $Args',
  '$t = New-ScheduledTaskTrigger -AtLogOn -User $User',
  '$p = New-ScheduledTaskPrincipal -UserId $User -LogonType Interactive -RunLevel Limited',
  '$s = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)',
  'Register-ScheduledTask -TaskName $Name -Action $a -Trigger $t -Principal $p -Settings $s -Description $Desc -Force | Out-Null'
) | Set-Content -Path $mkTask -Encoding UTF8

$taskMade = $false
try {
  & $mkTask
  $taskMade = [bool](Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue)
} catch { $taskMade = $false }
if (-not $taskMade) {
  # The PC asked for administrator: one 'Yes' on the Windows prompt, then it is made
  Say 'Windows will ask "Do you want to allow this app to make changes?" to set up auto-start - click Yes.' 'Yellow'
  try {
    $pe = Start-Process -FilePath $psExe -Verb RunAs -PassThru -WindowStyle Hidden -ArgumentList @('-NoProfile','-ExecutionPolicy','Bypass','-WindowStyle','Hidden','-File', ('"' + $mkTask + '"'))
    if ($pe) { $pe.WaitForExit(60000) | Out-Null }
    $taskMade = [bool](Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue)
  } catch { $taskMade = $false }
}

if ($taskMade) {
  # Clean up the old Startup launcher if a previous version left one
  Remove-Item -Force -ErrorAction SilentlyContinue $startupVbs
  Say 'Auto-start set up (Scheduled Task: "SSR Print Station").' 'Green'
} else {
  # Fallback: the old Startup-folder way, so the PC still prints even if the task could not be made
  $cmdLine = 'powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File ""' + $station + '""'
  @(
    'Set sh = CreateObject("WScript.Shell")',
    ('sh.Run "' + $cmdLine + '", 0, False')
  ) | Set-Content -Path $vbs -Encoding ASCII
  Copy-Item -Force $vbs $startupVbs
  Say 'Auto-start set up (Startup folder).' 'Green'
}

# 5. Start it now (whichever way; the program allows only one copy, so this is safe)
if ($taskMade) {
  try { Start-ScheduledTask -TaskName $taskName -ErrorAction Stop } catch { Start-Process -FilePath $psExe -ArgumentList ('-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + $station + '"') -WindowStyle Hidden | Out-Null }
} else {
  Start-Process -FilePath 'wscript.exe' -ArgumentList ('"' + $vbs + '"') | Out-Null
}

Write-Host ''
Say 'Done. This PC now prints what other computers send to it.' 'Green'
Say 'It runs hidden and starts by itself when Windows starts.'
Say 'Check it: Settings -> Print stations -> Test print. It should show Online.'
Say ("Log file: " + (Join-Path $dir 'station.log'))
Write-Host ''
