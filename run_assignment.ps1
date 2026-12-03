Write-Host "=========================================" -ForegroundColor Cyan
Write-Host "CareerBridge Assessment Platform" -ForegroundColor Cyan
Write-Host "=========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "This will start the assessment platform WITHOUT requiring MongoDB." -ForegroundColor Yellow
Write-Host "All data is stored in memory (resets on server restart)." -ForegroundColor Yellow
Write-Host ""
Write-Host "Starting server..." -ForegroundColor Green

Set-Location "backend"

Write-Host ""
Write-Host "Installing dependencies (if needed)..." -ForegroundColor Green
npm install --silent

Write-Host ""
Write-Host "Starting server without MongoDB..." -ForegroundColor Green
Write-Host ""
Write-Host "Demo Credentials:" -ForegroundColor Cyan
Write-Host "  CDC:     cdc@placementpro.com / cdc123" -ForegroundColor White
Write-Host "  Student: student@placementpro.com / student123" -ForegroundColor White
Write-Host ""
Write-Host "Access at: http://localhost:5000" -ForegroundColor Green
Write-Host ""
Write-Host "Press Ctrl+C to stop the server" -ForegroundColor Yellow
Write-Host "=========================================" -ForegroundColor Cyan
Write-Host ""

node server_no_mongo.js