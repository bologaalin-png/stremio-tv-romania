#!/data/data/com.termux/files/usr/bin/bash
set -e
pkg update -y
pkg install nodejs-lts unzip -y
cd "$HOME"
mkdir -p filelist-stream
echo "Copiază arhiva Filelist-Stream-Android.zip în Downloads, apoi rulează:"
echo "cp /sdcard/Download/Filelist-Stream-Android.zip \$HOME/"
echo "unzip -o Filelist-Stream-Android.zip -d filelist-stream"
echo "cd filelist-stream && npm install && npm start"
