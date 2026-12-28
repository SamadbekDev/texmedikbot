# TexMedik bot — doimiy ishlatish (kuzatuvchi)
# Cloudflare tunnel + bot serverini ishga tushiradi, har 15 soniyada tekshiradi va to'xtasa qayta yoqadi.
# Tunnel qayta ochilganda yangi manzil .env dagi WEBAPP_URL ga yoziladi va bot qayta ishga tushadi
# (bot ishga tushganda «Do'kon» menyu tugmasini yangi manzilga o'zi moslaydi).
#
# Qo'lda ishga tushirish:   powershell -ExecutionPolicy Bypass -File run\start-bot.ps1
# Windows bilan avtomatik:  run\install-autostart.ps1

$ErrorActionPreference = 'Continue'
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root
$LogDir = Join-Path $Root 'logs'
New-Item -ItemType Directory -Force $LogDir | Out-Null
$EnvFile = Join-Path $Root '.env'
$Port = 3000

# Faqat bitta nusxa ishlasin
$created = $false
$mutex = New-Object System.Threading.Mutex($true, 'Local\TexMedikBotSupervisor', [ref]$created)
if (-not $created) { Write-Host 'Allaqachon ishlayapti.'; exit 0 }

function Write-Log($msg) {
  $line = "{0}  {1}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $msg
  Add-Content -Path (Join-Path $LogDir 'supervisor.log') -Value $line -Encoding utf8
}

function Find-Exe($name, $fallbacks) {
  foreach ($f in $fallbacks) { if ($f -and (Test-Path $f)) { return $f } }
  $c = Get-Command $name -ErrorAction SilentlyContinue
  if ($c) { return $c.Source }
  throw "$name topilmadi"
}
$Node = Find-Exe 'node' @('C:\nvm4w\nodejs\node.exe', 'C:\Program Files\nodejs\node.exe')
$Cloudflared = Find-Exe 'cloudflared' @('C:\Program Files (x86)\cloudflared\cloudflared.exe', 'C:\Program Files\cloudflared\cloudflared.exe')

function Set-EnvValue([string]$key, [string]$value) {
  $lines = if (Test-Path $EnvFile) { Get-Content $EnvFile -Encoding utf8 } else { @() }
  $found = $false
  $out = foreach ($l in $lines) {
    if ($l -match "^\s*$key\s*=") { $found = $true; "$key=$value" } else { $l }
  }
  if (-not $found) { $out = @($out) + "$key=$value" }
  [System.IO.File]::WriteAllLines($EnvFile, [string[]]$out, (New-Object System.Text.UTF8Encoding($false)))
}

# 3000-portni egallab qolgan eski bot jarayonini to'xtatish
function Stop-PortOwner {
  $conns = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
  foreach ($c in $conns) {
    $p = Get-Process -Id $c.OwningProcess -ErrorAction SilentlyContinue
    if ($p -and $p.ProcessName -eq 'node') {
      Write-Log "Eski node jarayoni to'xtatildi (PID $($p.Id))"
      Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue
    }
  }
}

$script:Tunnel = $null
$script:Bot = $null
$script:Url = $null

function Start-Tunnel {
  $err = Join-Path $LogDir 'tunnel.log'
  $out = Join-Path $LogDir 'tunnel.out.log'
  Remove-Item $err, $out -ErrorAction SilentlyContinue
  $script:Tunnel = Start-Process -FilePath $Cloudflared `
    -ArgumentList @('tunnel', '--no-autoupdate', '--url', "http://localhost:$Port") `
    -RedirectStandardError $err -RedirectStandardOutput $out -WindowStyle Hidden -PassThru
  # Manzil paydo bo'lishini kutamiz (60 soniyagacha)
  for ($i = 0; $i -lt 60; $i++) {
    Start-Sleep -Seconds 1
    $text = [string](Get-Content $err -Raw -ErrorAction SilentlyContinue) + [string](Get-Content $out -Raw -ErrorAction SilentlyContinue)
    # api.trycloudflare.com — Cloudflare'ning xizmat manzili (xato xabarlarida chiqadi), tunnel emas
    $m = [regex]::Match($text, 'https://(?!api\.)[a-z0-9-]+\.trycloudflare\.com')
    if ($m.Success) {
      $newUrl = $m.Value + '/'
      $script:Url = $newUrl
      Set-EnvValue 'WEBAPP_URL' $newUrl
      Write-Log "Tunnel ochildi: $newUrl (PID $($script:Tunnel.Id))"
      return $true
    }
    if ($script:Tunnel.HasExited) { break }
  }
  Write-Log "Tunnel manzilini olib bo'lmadi"
  if (-not $script:Tunnel.HasExited) { Stop-Process -Id $script:Tunnel.Id -Force -ErrorAction SilentlyContinue }
  return $false
}

function Start-Bot {
  if ($script:Bot -and -not $script:Bot.HasExited) { Stop-Process -Id $script:Bot.Id -Force -ErrorAction SilentlyContinue; Start-Sleep -Seconds 1 }
  Stop-PortOwner
  $script:Bot = Start-Process -FilePath $Node -ArgumentList 'server.js' -WorkingDirectory $Root `
    -RedirectStandardOutput (Join-Path $LogDir 'bot.log') -RedirectStandardError (Join-Path $LogDir 'bot.err.log') `
    -WindowStyle Hidden -PassThru
  Write-Log "Bot ishga tushdi (PID $($script:Bot.Id))"
}

function Save-Pids {
  @{ supervisor = $PID; tunnel = $script:Tunnel.Id; bot = $script:Bot.Id; url = $script:Url } |
    ConvertTo-Json | Set-Content (Join-Path $LogDir 'pids.json') -Encoding utf8
}

Write-Log '=== Kuzatuvchi ishga tushdi ==='
while (-not (Start-Tunnel)) { Start-Sleep -Seconds 20 }
Start-Bot
Save-Pids

while ($true) {
  Start-Sleep -Seconds 15
  if ($script:Tunnel.HasExited) {
    Write-Log "Tunnel to'xtadi (kod $($script:Tunnel.ExitCode)) — qayta ochilmoqda"
    while (-not (Start-Tunnel)) { Start-Sleep -Seconds 20 }
    Start-Bot   # yangi manzil bilan
    Save-Pids
    continue
  }
  if ($script:Bot.HasExited) {
    Write-Log "Bot to'xtadi (kod $($script:Bot.ExitCode)) — qayta ishga tushirilmoqda"
    Start-Sleep -Seconds 3
    Start-Bot
    Save-Pids
  }
}
