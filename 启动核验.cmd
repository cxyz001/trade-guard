@echo off
setlocal
cd /d "%~dp0"
title TradeGuard - http://127.0.0.1:8731
echo TradeGuard  http://127.0.0.1:8731
echo Keep this window open while using TradeGuard.
py -3.11 -B server.py --open
if errorlevel 1 pause
