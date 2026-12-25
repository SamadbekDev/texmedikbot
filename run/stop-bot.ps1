# TexMedik bot — to'xtatish (kuzatuvchi, tunnel va bot)
$Root = Split-Path -Parent $PSScriptRoot
$PidFile = Join-Path $Root 'logs\pids.json'

Stop-ScheduledTask -TaskName 'TexMedikBot' -ErrorAction SilentlyContinue

if (Test-Path $PidFile) {
  $p = Get-Content $PidFile -Raw | ConvertFrom-Json
  foreach ($id in @($p.supervisor, $p.bot, $p.tunnel)) {
    if ($id) { Stop-Process -Id $id -Force -ErrorAction SilentlyContinue }
  }
  Remove-Item $PidFile -ErrorAction SilentlyContinue
}
Write-Host "To'xtatildi."
