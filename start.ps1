param(
    [switch]$NoBrowser
)

$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendDir = Join-Path $RootDir "backend"
$FrontendDir = Join-Path $RootDir "frontend"

Write-Host ""
Write-Host "=====================================================================" -ForegroundColor Green
Write-Host "  KaniNilam (KKH-25) - Panchayat Infrastructure Digital Twin" -ForegroundColor Cyan
Write-Host "  DRDA Kanniyakumari | Govt. of Tamil Nadu" -ForegroundColor DarkCyan
Write-Host "=====================================================================" -ForegroundColor Green

# 1. Ensure Backend Python Venv
$VenvPython = Join-Path $BackendDir ".venv\Scripts\python.exe"
if (-not (Test-Path $VenvPython)) {
    Write-Host "[1/4] Creating Python virtual environment in /backend/.venv..." -ForegroundColor Yellow
    python -m venv (Join-Path $BackendDir ".venv") --system-site-packages
    & $VenvPython -m pip install -r (Join-Path $BackendDir "requirements.txt")
} else {
    Write-Host "[1/4] Backend Python environment verified." -ForegroundColor Green
}

# 2. Ensure Frontend Node Modules
if (-not (Test-Path (Join-Path $FrontendDir "node_modules"))) {
    Write-Host "[2/4] Installing Frontend dependencies in /frontend..." -ForegroundColor Yellow
    Push-Location $FrontendDir
    npm install --no-audit --no-fund
    Pop-Location
} else {
    Write-Host "[2/4] Frontend node_modules verified." -ForegroundColor Green
}

# 3. Launch FastAPI Backend (Port 8000)
Write-Host "[3/4] Starting FastAPI + Scikit-Learn ML Backend on http://127.0.0.1:8000 ..." -ForegroundColor Cyan
$BackendProc = Start-Process -FilePath $VenvPython `
    -ArgumentList "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8000" `
    -WorkingDirectory $BackendDir `
    -PassThru -WindowStyle Normal

# 4. Launch Vite React Frontend (Port 5173)
Write-Host "[4/4] Starting React + MapLibre 3D Twin Frontend on http://localhost:5173 ..." -ForegroundColor Cyan
$FrontendProc = Start-Process -FilePath "cmd.exe" `
    -ArgumentList "/c", "npm run dev -- --host 127.0.0.1 --port 5173" `
    -WorkingDirectory $FrontendDir `
    -PassThru -WindowStyle Normal

# Wait briefly for backend readiness
for ($i = 0; $i -lt 15; $i++) {
    Start-Sleep -Seconds 1
    try {
        $resp = Invoke-RestMethod -Uri "http://127.0.0.1:8000/api/health" -TimeoutSec 2
        if ($resp.status -eq "operational") { break }
    } catch {}
}

Write-Host ""
Write-Host "---------------------------------------------------------------------" -ForegroundColor Green
Write-Host "  KaniNilam Command Center is LIVE!" -ForegroundColor Green
Write-Host "  -> Digital Twin UI : http://localhost:5173" -ForegroundColor White
Write-Host "  -> FastAPI Docs    : http://127.0.0.1:8000/docs" -ForegroundColor Gray
Write-Host "  -> Backend PID     : $($BackendProc.Id) | Frontend PID : $($FrontendProc.Id)" -ForegroundColor DarkGray
Write-Host "---------------------------------------------------------------------" -ForegroundColor Green

if (-not $NoBrowser) {
    Start-Process "http://localhost:5173"
}
