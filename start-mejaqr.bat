@echo off
rem Menjalankan MejaQR untuk dipakai di jaringan kafe. Klik dua kali, atau jadwalkan di Task Scheduler (saat komputer menyala).
cd /d "%~dp0"
if not exist ".next\BUILD_ID" (
  echo Membangun aplikasi untuk pertama kali, mohon tunggu...
  call npm run build
  if errorlevel 1 ( echo Build gagal. Lihat pesan di atas. & pause & exit /b 1 )
)
echo MejaQR berjalan. Jangan tutup jendela ini selama kafe buka.
call npm run start -- -H 0.0.0.0 -p 3000
pause
