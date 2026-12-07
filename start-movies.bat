@echo off
cd /d "%~dp0"
start "Movies server" /min powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve.ps1"
