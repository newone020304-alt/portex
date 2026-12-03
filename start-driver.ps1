# Launch Standalone Driver Terminal App (Port 3002)
Write-Host "Launching Standalone Driver Terminal on Port 3002..." -ForegroundColor Yellow
Set-Location "$PSScriptRoot\apps\driver"
npm run dev
