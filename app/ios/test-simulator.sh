#!/usr/bin/env bash
# Run from app/ after Capacitor sync. A fresh simulator keeps first-launch state
# predictable and leaves any simulator used for manual development alone.
set -euo pipefail

device=$(xcrun simctl create "Firewalker smoke $$" com.apple.CoreSimulator.SimDeviceType.iPhone-16)
trap 'xcrun simctl delete "$device"' EXIT

xcodebuild test -project ios/App/App.xcodeproj -scheme App \
  -destination "platform=iOS Simulator,id=$device" -parallel-testing-enabled NO \
  -only-testing:AppUITests -quiet
