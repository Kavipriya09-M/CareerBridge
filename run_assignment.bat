@echo off
echo =========================================
echo CareerBridge Assessment Platform
echo =========================================
echo.
echo This will start the assessment platform WITHOUT requiring MongoDB.
echo All data is stored in memory (resets on server restart).
echo.
echo Starting server...

cd backend
echo.
echo Installing dependencies (if needed)...
call npm install --silent

echo.
echo Starting server without MongoDB...
echo.
echo Demo Credentials:
echo   CDC:     cdc@placementpro.com / cdc123
echo   Student: student@placementpro.com / student123
echo.
echo Access at: http://localhost:5000
echo.
echo Press Ctrl+C to stop the server
echo =========================================
echo.

node server_no_mongo.js