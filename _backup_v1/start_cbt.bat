@echo off
title JEE Main Maths PYQ CBT Server
cd /d "%~dp0"
echo Starting local server on http://localhost:8765 ...
start "" "http://localhost:8765"
python -m http.server 8765
pause
