# Start PORTEX Backend, Customer App, Ops Admin, and Driver App simultaneously in separate windows
Write-Host "================================================================" -ForegroundColor Cyan
Write-Host "   Launching PORTEX 3-App Marketplace Architecture (Delhi NCR)  " -ForegroundColor Cyan
Write-Host "================================================================" -ForegroundColor Cyan

# 1. Launch NestJS Backend API (Port 4000)
Write-Host "1. Launching NestJS Backend Modular Monolith (Port 4000)..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$PSScriptRoot\apps\api'; npm run dev"

# 2. Launch Customer Web Application (Port 3000)
Write-Host "2. Launching Customer Logistics App (Port 3000)..." -ForegroundColor Green
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$PSScriptRoot\apps\web'; npm run dev"

# 3. Launch Standalone Ops Admin Dashboard (Port 3001)
Write-Host "3. Launching Standalone Ops Admin Dashboard (Port 3001)..." -ForegroundColor Magenta
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$PSScriptRoot\apps\admin'; npm run dev"

# 4. Launch Standalone Driver Terminal App (Port 3002)
Write-Host "4. Launching Standalone Driver Portal & Dispatch Terminal (Port 3002)..." -ForegroundColor DarkCyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$PSScriptRoot\apps\driver'; npm run dev"

Write-Host "`nAll 4 services are launching in dedicated windows!" -ForegroundColor Cyan
Write-Host "----------------------------------------------------------------" -ForegroundColor Gray
Write-Host "1. Customer Web App:    http://localhost:3000" -ForegroundColor White
Write-Host "2. Standalone Ops Admin: http://localhost:3001" -ForegroundColor White
Write-Host "3. Standalone Driver App: http://localhost:3002" -ForegroundColor White
Write-Host "4. Backend REST API:    http://localhost:4000/api/v1" -ForegroundColor White
Write-Host "5. Swagger API Docs:    http://localhost:4000/docs" -ForegroundColor White
Write-Host "6. WebSocket Gateway:   ws://localhost:4000/events" -ForegroundColor White
Write-Host "----------------------------------------------------------------" -ForegroundColor Gray
