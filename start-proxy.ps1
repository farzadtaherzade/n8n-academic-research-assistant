param([int]$LocalPort = 10808, [switch]$Apply)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$addr = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object InterfaceAlias -Like 'vEthernet (WSL*' | Select-Object -First 1).IPAddress
if (!$addr) { throw 'Start Docker and WSL first' }
$existing = Get-NetTCPConnection -LocalAddress $addr -LocalPort 19108 -State Listen -ErrorAction SilentlyContinue
if (!$existing) {
  $worker = Start-Process -FilePath (Get-Command node.exe).Source -WindowStyle Hidden -WorkingDirectory $PSScriptRoot -ArgumentList @('windows-proxy.js',"$LocalPort") -PassThru
  Start-Sleep 2
  if ($worker.HasExited) { throw 'The WSL proxy bridge could not start.' }
} else {
  $process = Get-CimInstance Win32_Process -Filter "ProcessId=$($existing.OwningProcess)"
  if ($process.CommandLine -notmatch 'windows-proxy.js') { throw 'Port 19108 already in use.' }
}
$url = "http://${addr}:19108"
if ($Apply) {
  $path = (Resolve-Path .env).Path
  $config = [IO.File]::ReadAllText($path)
  foreach ($name in @('TELEGRAM_PROXY','ACADEMIC_PROXY')) {
    if ($config -match "(?m)^$name=") {
      $config = $config -replace "(?m)^$name=[^\r\n]*","$name=$url"
    } else { $config += "`n$name=$url`n" }
  }
  [IO.File]::WriteAllText($path,$config)
  docker compose up -d --wait
  if ($LASTEXITCODE) { throw 'Compose failed' }
}
Write-Output $url
