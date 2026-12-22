@echo off
title ChemGram - JEE Chemistry Studio
set "NODE=node"
where node >nul 2>&1 || set "NODE=C:\Program Files\nodejs\node.exe"
if not exist "%NODE%" (
  start "" "%~dp0chem\index.html"
  exit /b 0
)
start "ChemGram Local Server" /min "%NODE%" "%~dp0server.js"
timeout /t 1 /nobreak >nul
start "" "http://127.0.0.1:8765/chem/"
