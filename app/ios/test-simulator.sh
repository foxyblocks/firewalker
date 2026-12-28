#!/usr/bin/env bash
# Run from app/ after Capacitor sync. A fresh simulator keeps first-launch state
# predictable and leaves any simulator used for manual development alone.
set -euo pipefail

device=$(xcrun simctl create "Firewalker smoke $$" com.apple.CoreSimulator.SimDeviceType.iPhone-16)
trap 'xcrun simctl delete "$device"' EXIT

# A newly created simulator can still be migrating system data when Xcode
# starts the UI test. Let that work overlap compilation, then wait for the
# OS before XCUIApplication.launch starts its own timeout.
xcrun simctl boot "$device"
target=(
  -project ios/App/App.xcodeproj -scheme App
  -destination "platform=iOS Simulator,id=$device"
  -parallel-testing-enabled NO -only-testing:AppUITests
)
xcodebuild build-for-testing "${target[@]}" -quiet
xcrun simctl bootstatus "$device"
xcodebuild test-without-building "${target[@]}"
