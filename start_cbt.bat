@echo off
title Neha PYQ Studio - Local Server
cd /d "%~dp0"
set "NODE_EXE=node"
where node >nul 2>&1
if errorlevel 1 (
  if exist "C:\Program Files\nodejs\node.exe" (
    set "NODE_EXE=C:\Program Files\nodejs\node.exe"
  ) else (
    echo Node.js was not found. Opening index.html directly.
    start "" "%~dp0index.html"
    pause
    exit /b 0
  )
)
"%NODE_EXE%" "%~dp0server.js" --open
if errorlevel 1 pause
