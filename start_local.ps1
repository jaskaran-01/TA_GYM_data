param()

$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

Write-Host "Project root: $root" -ForegroundColor Cyan

$venvPython = Join-Path $root ".venv\Scripts\python.exe"
if (-not (Test-Path $venvPython)) {
    Write-Host "Creating virtual environment..." -ForegroundColor Yellow
    python -m venv .venv
}

Write-Host "Installing backend dependencies..." -ForegroundColor Yellow
& $venvPython -m pip install --upgrade pip
& $venvPython -m pip install -r requirements.txt

Push-Location (Join-Path $root "frontend")
try {
    if (-not (Test-Path "node_modules")) {
        Write-Host "Installing frontend dependencies..." -ForegroundColor Yellow
        npm install
    }
}
finally {
    Pop-Location
}

if (-not $env:DATABASE_URL) {
    Write-Host "DATABASE_URL not set. Using default from main.py." -ForegroundColor DarkYellow
}

Write-Host "Starting frontend dev server (npm run dev)..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoProfile", "-NoExit", "-Command", "cd `"$root\frontend`"; npm run dev"

Write-Host "Starting backend with python main.py..." -ForegroundColor Green
Set-Location $root
& $venvPython main.py
