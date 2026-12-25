#!/bin/bash
# SPDX-License-Identifier: GPL-3.0-only
set -eu
cd "$(dirname "$0")/.."
app="${ECLIPSE_APP:-$PWD/build/Eclipse.app}"
mkdir -p "$app/Contents/"{MacOS,Resources}
cp companion/{index.html,dials.js,lcd.js,panel.js,panel.css} "$app/Contents/Resources/"
cat > "$app/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>Eclipse</string>
<key>CFBundleIdentifier</key><string>com.milesromney.eclipse.fm1</string>
<key>CFBundleExecutable</key><string>Eclipse</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>0.3</string>
<key>CFBundleVersion</key><string>3</string>
<key>NSHighResolutionCapable</key><true/>
<key>NSMicrophoneUsageDescription</key><string>Monitor your FM-1 USB audio on Mac speakers. Eclipse only selects the Felucca USB audio input.</string>
</dict></plist>
PLIST
swiftc -swift-version 5 -O companion/main.swift -o "$app/Contents/MacOS/Eclipse"
codesign --force --sign - "$app"
echo "$app"
