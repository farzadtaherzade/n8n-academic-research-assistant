$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (!(Test-Path .env)) { throw 'Copy .env.example to .env and configure your provider first.' }
$path = (Resolve-Path .env).Path
$config = [IO.File]::ReadAllText($path)
foreach ($key in @('POSTGRES_PASSWORD')) {
  if ($config -match "(?m)^$key=[^\r\n]+") { continue }
  $bytes = New-Object byte[] 32
  $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
  $rng.GetBytes($bytes)
  $rng.Dispose()
  $value = [BitConverter]::ToString($bytes).Replace('-','')
  $config = $config -replace "(?m)^$key=\r?$", "$key=$value"
  if ($config -notmatch "(?m)^$key=") { $config += "`n$key=$value`n" }
  [IO.File]::WriteAllText($path,$config)
}
function Invoke-ResearchCompose {
  docker compose @args
  if ($LASTEXITCODE) { throw 'Compose operation failed' }
}
$project = (docker compose config --format json | ConvertFrom-Json).name
if (!$project) { throw 'Compose project not found' }
$legacy = docker ps -q --filter "label=com.docker.compose.project=$project" --filter "label=com.docker.compose.service=telegram-bot"
if ($legacy) {
  docker stop $legacy
  if ($LASTEXITCODE) {throw 'Could not stop the old polling worker'}
}
Invoke-ResearchCompose up -d --wait
foreach ($file in @('workflow.json','workflows/scheduler.json','workflows/telegram.json','workflows/delivery.json')) {
  $id = (Get-Content -Raw -Encoding UTF8 $file | ConvertFrom-Json).id
  Invoke-ResearchCompose cp $file n8n:/tmp/research.json
  Invoke-ResearchCompose exec -T n8n n8n import:workflow --input=/tmp/research.json
  Invoke-ResearchCompose exec -T n8n n8n publish:workflow "--id=$id"
}
Invoke-ResearchCompose restart n8n
Invoke-ResearchCompose up -d --wait
