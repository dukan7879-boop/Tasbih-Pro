@echo off
setlocal enabledelayedexpansion

cd /d "%~dp0"

echo ===============================================
echo Tasbih Android Auto Build Script
echo ===============================================
echo.

if not exist "package.json" (
  echo [ERROR] package.json not found. Run this script from project root.
  exit /b 1
)

if not exist "node_modules" (
  echo [INFO] node_modules not found. Installing dependencies...
  call npm install
  if errorlevel 1 (
    echo [ERROR] npm install failed.
    exit /b 1
  )
)

if exist "C:\Program Files\Java\jdk-17\bin\java.exe" (
  set "JAVA_HOME=C:\Program Files\Java\jdk-17"
  set "PATH=%JAVA_HOME%\bin;%PATH%"
  echo [INFO] Using JAVA_HOME=!JAVA_HOME!
) else (
  echo [WARN] JDK 17 not found at C:\Program Files\Java\jdk-17
  echo [WARN] Continuing with current Java environment.
)

echo.
echo [1/4] Building web app...
call npm run build
if errorlevel 1 (
  echo [ERROR] Web build failed.
  exit /b 1
)

echo.
echo [2/4] Syncing Capacitor Android project...
call npx cap sync android
if errorlevel 1 (
  echo [ERROR] Capacitor sync failed.
  exit /b 1
)

echo.
echo [3/4] Building Android debug APK...
cd /d "%~dp0android"
call gradlew.bat :app:assembleDebug
if errorlevel 1 (
  echo [ERROR] Android APK build failed.
  exit /b 1
)

echo.
echo [4/4] Build completed successfully.
echo APK path:
echo %~dp0android\app\build\outputs\apk\debug\app-debug.apk
echo.
pause
exit /b 0
