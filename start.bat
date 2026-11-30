@echo off
echo Starting Genie Portal...
echo.

REM Check if .env exists
if not exist .env (
    echo ERROR: .env file not found!
    echo Please create a .env file with your PERPLEXITY_API_KEY.
    echo Example: PERPLEXITY_API_KEY="your-api-key-here"
    pause
    exit /b 1
)

REM Check if node_modules exists
if not exist node_modules (
    echo Installing dependencies...
    call npm install
    if errorlevel 1 (
        echo ERROR: Failed to install dependencies!
        pause
        exit /b 1
    )
)

echo Starting server...
call npm run dev
