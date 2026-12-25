# TexMedik bot — Windows'ga kirganda avtomatik ishga tushadigan qilish (Task Scheduler)
# Ishlatish:   powershell -ExecutionPolicy Bypass -File run\install-autostart.ps1
# O'chirish:   Unregister-ScheduledTask -TaskName TexMedikBot -Confirm:$false
$Script = Join-Path $PSScriptRoot 'start-bot.ps1'
$action = New-ScheduledTaskAction -Execute 'powershell.exe' `
  -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$Script`"" `
  -WorkingDirectory (Split-Path -Parent $PSScriptRoot)
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$settings = New-ScheduledTaskSettingsSet `
  -ExecutionTimeLimit ([TimeSpan]::Zero) `
  -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable `
  -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) `
  -MultipleInstances IgnoreNew
Register-ScheduledTask -TaskName 'TexMedikBot' -Action $action -Trigger $trigger -Settings $settings `
  -Description 'TexMedik Telegram bot + Cloudflare tunnel (kuzatuvchi)' -Force | Out-Null
Write-Host "O'rnatildi: TexMedikBot (Windows'ga kirganda ishga tushadi)"
