@echo off
chcp 65001 >nul
title Spiżarnia Domowa (http://localhost:8090)
cd /d "%~dp0"

echo ========================================================
echo   Spiżarnia Domowa - lokalny serwer (port 8090)
echo   Adres: http://localhost:8090
echo   Zamknij to okno lub naciśnij Ctrl+C, aby zakończyć.
echo ========================================================
echo.

start "" "http://localhost:8090"
python -m http.server 8090
if errorlevel 1 (
    echo.
    echo Nie udało się uruchomić serwera Python na porcie 8090.
    pause
)
