# Firewalker

Wearable LED-shoe firmware. **PlatformIO + Arduino framework** (see
`docs/adr/0001-use-platformio-arduino-framework.md`). Current board: Seeed Studio XIAO
MG24 Sense (see `docs/adr/0004-mg24-sense-and-ble-remote.md`).

**Current phase: the MG24 migration (FOX-271, `specs/mg24-migration-spec.md`).** Drive
one BTF FCOB strip (WS2812B-compatible, 160 pixels per meter) on D10 from the board's
onboard motion sensor. The strip is a closed ring around the foot, about 69 cm or 110
pixels. Each controller saves its own pixel count, toe, and heel, set from a remote, and
starts from the uncut 160 pixels. The app (`final_app`) runs
runtime-switchable **patterns**, all **recipes**, built in or uploaded. Built-ins include
`rainbow-pool` (a cycling spectrum pooled toward the down-end by tilt, with stomp trails),
`fire-stomp` (stomp-spawned fire bands), and `comet`
(`specs/recipe-engine-spec.md`). A stomp is an IMU acceleration spike. Both
shoes run one identical firmware binary. Each controller saves its own pattern,
brightness, soft brightness cap, calibrated 3D poses (neutral, heel, toe), and strip layout in flash. A **remote** controls running firmware
over BLE or the USB console with one line protocol. Out of scope: the 2-D "perimeter
bubble" flow, multiple strips per shoe, synchronization between shoes, and the final
battery and enclosure. Don't over-engineer ahead of working hardware.

## Project map

- `include/config.h` — all hardware/behavior knobs, named by owning module (`STRIP_*`, `IMU_*`,
  `CALIBRATION_*`, `ORIENTATION_LIMITS`, `SETTINGS_*`, `REMOTE_*`). Never hard-code these in source files.
  Visual knobs live in the recipe files in `patterns/`.
- `src/main.cpp` — tiny Arduino dispatcher into the selected mode.
- `src/modes/` — compile-time builds (`final_app`, `imu_debug`, `bench`), chosen by
  `platformio.ini` build flags via `include/modes/mode_select.h`.
- `src/patterns/recipe_pattern.cpp` — connects the pure recipe engine to the strip behind
  the `Pattern` interface (`include/patterns/pattern.h`). One instance loads any built-in or
  uploaded recipe; both the app and bench builds use it.
- `src/firewalker_strip.cpp` — the strip driver behind `LedStrip`: hardware-timed, SPI + DMA on D10.
- `src/firewalker_imu.cpp` — shared IMU service: read, complementary-filter tilt, calibrated
  poses, stomp detect.
- `src/firewalker_remote.cpp` — the USB console and BLE service behind one line-based
  interface. The commands and replies are in `docs/remote-protocol.md`.
- `src/firewalker_settings_store.cpp` — saves settings to flash (NVM3).
- `src/firewalker_core.cpp` — shared hardware services: strip, status light, idle fill.
- `include/firewalker_fusion.h`, `firewalker_orientation.h`, `firewalker_strip_map.h`,
  `firewalker_calibration.h`, `firewalker_settings.h`, `firewalker_remote_protocol.h` — pure,
  Arduino-free logic that `test/` exercises off-hardware.
- `tools/pio/mg24_stack.py` — PlatformIO build step: picks the core's radio stack, pins
  Arm's compiler, and makes uploads target exactly one board.
- `tools/cli/` and `./cli` — the bench tool. With no arguments it opens the TUI
  (`internal/tui`), and its subcommands do the same jobs for scripts. `internal/bench` is what a
  test is, `boards` is which board, `link` talks to it, `flash` runs PlatformIO, and `webapp`
  serves the phone remote.
- `test/` — host-native Unity tests for the pure logic (`pio test -e native`).
- `app/` — the Capacitor iPhone remote (React + TypeScript, Bun). Each boot has one
  Configuration/Diagnostics detail screen. Shared controls live in `app/src/ui/components/`,
  with their Storybook stories alongside them and config in `app/.storybook/`.
  Reuse those controls when changing the remote. The iPhone build also runs **pattern sync**:
  it downloads main's **pattern catalog** and uploads it to each boot as it connects
  (`app/src/core/patternLibrary.ts`, `syncPlan.ts`, `patternSync.ts`; ADR-0007). See `app/README.md`.
- `designer/` — the pattern designer: a web app that edits and simulates pattern recipes
  (React + TypeScript, Bun, port 5174). Its `src/engine/strip.ts` ports
  `firewalker_strip_map.h`, so a change to the strip map changes both. See `designer/README.md`.
- `patterns/` — kept pattern recipes, one JSON file each. Format: `docs/recipe-format.md`.
  `built-ins.txt` lists the ones compiled into the firmware. Each push to `main` publishes all of
  them as the pattern catalog (`.github/workflows/publish-catalog.yml`, built by
  `designer/server/catalog.ts`) to `https://cdn.foxyblocks.com/files/firewalker-catalog.json`.
- `shared/` — code both `app/` and `designer/` import, with no designer compiler in it so the
  phone's bundle can take it: the line protocol framing (`lineSession.ts`), the recipe upload
  exchange (`bootSession.ts`), compiled-recipe checks and the CRC (`recipeBinary.ts`), the
  catalog format (`patternCatalog.ts`), and the pretend boot's recipe slots (`fakeRecipeBoot.ts`).
- `include/firewalker_recipe.h`, `firewalker_recipe_engine.h`, `firewalker_recipe_upload.h`,
  `firewalker_pattern_list.h` — pure recipe logic that `test/` exercises. The engine is a port of
  `designer/src/engine/engine.ts`, and `test/fixtures/recipe-frames/` keeps the two matching.
- `include/generated/` — the format's tables and the built-in recipes, generated by
  `bun run build-recipes` in `designer/`, so firmware builds don't need Bun.
- `src/firewalker_recipe_store.cpp` — saves uploaded recipes to flash (NVM3).
- `CONTEXT.md` — domain glossary; reuse these terms.
- `docs/wiring.md`, `docs/power-budget.md` — wiring and current math.
- `docs/remote-protocol.md` — what the iPhone app and USB console speak.
- `docs/recipe-format.md` — the pattern recipe format the designer writes.
- `docs/open-questions.md` — unresolved hardware facts + the mounted-shoe checklist.
- `docs/adr/` — durable decisions.

## Build / upload / monitor

```bash
pio run                                # build the default app
pio run -e final_app -t upload         # flash the app (the same on both shoes)
pio run -e imu_debug -t upload         # flash the motion calibration build
pio run -e strip_test -t upload        # cycle colors on every pixel
pio run -e strip_off -t upload         # blank every pixel
pio device monitor                     # USB console + logs at 115200 baud
pio test -e native                     # host-native tests of the pure logic
(cd tools/cli && go test ./...)       # tests for the bench CLI

./cli                                 # the bench TUI: flash, test, and read logs
./cli app                             # flash the app onto the one connected board
./cli web                             # build the phone remote and open it in a browser
./cli install rainbow-pool --motion --log-motion # one-off strip test, see README.md
```

With two boards connected, uploads refuse to guess. Add `--upload-port <usb serial>`;
`pio device list` shows each board's serial.

The USB port carries the sketch's `Serial` both ways, so logs and commands need no UART
adapter. Over SWD, `pio run -t upload` also recovers a board whatever it's running.

## Working conventions

- New skills and agent tooling must be platform-agnostic and work with both Claude
  and Codex. Keep shared instructions, skills, and commands in one place; use
  symlinks or thin platform-specific config files where each app requires them.
- Small, verifiable steps; build after meaningful changes.
- Run the iOS Simulator smoke test locally on a Mac when a change could affect
  the packaged iPhone app, such as native startup, Capacitor plugins, bundled
  assets, or boot discovery. Run it **last**, after the other relevant builds
  and tests pass, including `bun run --cwd app coverage` for remote changes.
  From the repo root, run `bun run --cwd app test:ios`. It creates a temporary
  simulator and uses pretend boots. CI covers the web bundle and WebKit journeys.
  Skip the simulator for unrelated changes. If a needed smoke test can't run,
  explain what blocked it in your final response.
- Hardware smoke tests are verified via serial / eyeball, not unit tests. A successful
  upload doesn't verify the LED signal, so check changes to the strip driver on the real
  strip. Use TDD (`/tdd`) for pure logic (the `pio test -e native` env exists for this —
  see `test/test_orientation/`), not bring-up.
- Use `/diagnose` for build / upload / serial / LED-behavior failures.

## Agent skills

`AGENTS.md` and `.agents/skills/` are the shared sources; `CLAUDE.md` and
`.claude/skills` symlink to them. Dev servers use the `dev` scripts in `app/` and
`designer/`; `.claude/launch.json` and `.codex/environments/environment.toml` expose
those same commands in each app.

In a fresh worktree, run `bash tools/setup-worktree.sh` before starting either web
app. It installs both folders' packages from their committed Bun lockfiles; Codex
runs the same script automatically through its worktree setup.

### Issue tracker

Issues & PRDs live in Linear — workspace `foxyblocks`, team `FOX`, project *Firewalker shoes*; driven via the `linear-cli` skill (always pass `--workspace foxyblocks`). See `docs/agents/issue-tracker.md`.

### Triage labels

The five triage roles map to Linear: `Triage` state, `Needs input` label, `ready-for-agent`/`ready-for-human` labels, `Canceled` state. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context — one `CONTEXT.md` + `docs/adr/` at the repo root (created lazily). See `docs/agents/domain.md`.
