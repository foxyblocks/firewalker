# Firewalker app

One desktop workspace for the remote and pattern designer, plus an iPhone build that
contains only the remote. The phone UI ships inside the Capacitor app and works without
a network. Boots keep running when either app goes away.

On your computer, switch between **Remote** and **Designer** at the top. Boot labels,
connections, and upload progress are shared: connect once, edit a recipe, send it, then
switch back to Remote. Recipe uploads finish before queued remote commands are sent.
The designer also works without any boots connected.

## Mobile Designer preview

On a PR preview deployment, append `?boot=fake&paired=1&mobile=designer` to the site URL.
For local testing run `bun run --cwd app dev` and [open the phone preview](http://localhost:5173/?boot=fake&paired=1&mobile=designer).
Only development and PR builds include this editor. It requires simulated boots.

Open **Comet** to try the layer stack. Motion, Audio and Stomp sit beside the
simulation so you can watch the boot while adjusting a layer. Tap the boot to
expand it. Select **Live** and confirm a target to send edits automatically,
or use **Send once** to stay in Simulation. Remote lists the resulting copy
as **My comet**. Leaving the editor stops live updates. Drafts survive tab
changes and clear on reload. Run `bun run --cwd app test:designer` to check
the preview in WebKit at both phone sizes.

## Desktop and hosted app

Live app: [Firewalker](https://firewalker.vercel.app/) (Vercel sign-in required).

The Vercel project is `firewalker` in the `foxyblockscom` team, connected to
`foxyblocks/firewalker` on GitHub. Pushes and merges to `main` deploy to production;
pull-request branch pushes create preview deployments and Vercel posts the preview
link on the PR. The project builds from the repository root.

From a fresh checkout, run `bash tools/setup-worktree.sh` at the repo root. Then:

```bash
bun run --cwd app dev       # http://localhost:5173, both sections
./cli web --dev            # same app, with the CLI managing the server
```

Local development saves recipes to `patterns/` through the designer's existing
endpoints. A production build includes the repo's recipes, and **Save** keeps your own
library in this browser on this device. **Download** and **Import** move recipes between
devices or back to the repo. Clearing this site's browser data removes local edits.
Existing drafts on localhost:5174 stay at that address; download them there and import
them into the combined app. A Vercel URL also has its own labels, permissions, and library.

`bun run build` creates the combined site in `dist/`. The root `vercel.json` installs
both packages, runs that build, and serves `app/dist`. Use the repository root as the
Vercel project root. The hosted app connects directly to nearby boots over USB or
Bluetooth in Chrome/Arc; Vercel never proxies a boot connection. Local USB process
troubleshooting is available only with the local dev server.

The Vercel commands pin Bun 1.4.0: the committed lockfiles use its version 2 format,
which older build-image Bun versions cannot read.

## iPhone build

`bun run build:native` uses a separate entry point and writes `dist-native/`, which
Capacitor bundles. The designer and desktop navigation are excluded. `bun run sync`
and `bun run ios` always select this build. `bun run dev:native` previews the remote
alone in a browser; use `--port 5174` if the combined app is already running.

It talks to each boot through the text protocol in
[`docs/remote-protocol.md`](../docs/remote-protocol.md).

### Internal TestFlight releases

After merging the changes you want, open [Deploy to TestFlight](https://github.com/foxyblocks/firewalker/actions/workflows/testflight.yml)
in GitHub Actions. Choose **Run workflow**, leave the branch on `main`, and run it.
Check **Build and verify the iPhone archive without uploading to Apple** for a dry run
that needs no Apple credentials. You can also run either command from the repo root.

```bash
gh workflow run testflight.yml --ref main -f build_only=true   # dry run
gh workflow run testflight.yml --ref main -f build_only=false  # upload
```

The [workflow](../.github/workflows/testflight.yml) builds the native remote at the
selected commit. A separate Mac signs it with Apple's cloud-managed certificate
and uploads it for internal testing only. A successful upload still needs Apple
processing. Merges alone never release the app. [Pattern sync](#pattern-sync)
continues independently.

#### One-time setup

1. Join the [Apple Developer Program](https://developer.apple.com/programs/enroll/).
   In [Identifiers](https://developer.apple.com/account/resources/identifiers/list),
   verify or register the explicit App ID `com.foxyblocks.firewalker` on the paid team.
   [Create an iOS app record](https://developer.apple.com/help/app-store-connect/create-an-app-record/add-a-new-app/)
   in App Store Connect with that bundle ID and a unique SKU such as `firewalker-ios`.
2. Under the app's **TestFlight → Internal Testing**, create a group, select
   **Enable automatic distribution**, and add yourself as a tester.
3. In **Users and Access → Integrations**, request API access if needed. Generate
   a dedicated [team API key](https://developer.apple.com/help/app-store-connect/get-started/app-store-connect-api/)
   with permission to provision the app, use [cloud signing](https://developer.apple.com/videos/play/wwdc2021/10204/)
   and upload builds. Team keys can access every app on the team. Download the
   `.p8` once and keep it outside the repo.
4. In GitHub **Settings → Environments**, restrict `testflight` to the `main`
   branch only. Add these **environment secrets**. Use the paid team's ID from
   Membership Details, which can differ from the one used to run locally.

   | Secret | Value |
   | --- | --- |
   | `APPLE_TEAM_ID` | Developer Program team ID |
   | `ASC_ISSUER_ID` | Issuer ID from Team Keys |
   | `ASC_KEY_ID` | Key ID of the dedicated key |
   | `ASC_PRIVATE_KEY` | Contents of the `.p8`, including both header and footer lines |

   To set the private key without pasting it, run
   `gh secret set ASC_PRIVATE_KEY --env testflight < /path/to/AuthKey_KEYID.p8`
   from the repo root.
5. Run the upload once. After Apple processes it, accept the invitation on your
   iPhone, install Firewalker in [TestFlight](https://testflight.apple.com/), and
   enable **Automatic Updates** on its page. Each build expires after 90 days.

### App icon and launch screen

Capacitor doesn't manage the icon. iOS reads it and the launch screen from the Xcode
asset catalog in `ios/App/App/Assets.xcassets`, and `bun run sync` only copies the web
build, so it leaves both alone.

| File | What it is |
| --- | --- |
| `AppIcon.appiconset/AppIcon-512@2x.png` | The app icon, 1024 px. iOS shrinks it for every other size. |
| `Splash.imageset/splash-2732x2732*.png` | The launch screen, three identical copies. iOS crops it to fill the screen. |

Both are drawn by `resources/app-icon/ember-neon.html`: the LED strip ring around the
foot, white-hot at the heel and cooling to red at the toe. To change them, edit that
file, open it in a browser, and save both PNGs. Browsers save PNGs with an alpha
channel, which App Store uploads reject, so remove it first (in Preview: File, Export,
untick Alpha). Copy the launch screen over all three splash files. If the old icon still
shows after a rebuild, delete the app and run it again, since iOS caches icons.

## Pattern sync

The iPhone build keeps each boot's patterns in step with `main`
([ADR-0007](../docs/adr/0007-sync-patterns-from-main.md)). Every push to `main` publishes the
pattern catalog, every recipe in `patterns/` compiled, to
`https://cdn.foxyblocks.com/files/firewalker-catalog.json`. The app downloads it when it opens and
whenever it returns to the foreground, and keeps the last good copy for when there's no signal.

When a boot connects, the app uploads the patterns it lacks or has a different version of, one at
a time, so taps still get through. It never changes which pattern is running. "Syncing patterns
3 of 7" shows above the tiles while it works, and nothing shows once the boot is up to date. A
notice says when a boot needs a firmware update for some patterns or has run out of slots.

Main is canonical. A recipe sent from the designer under a main pattern's name goes back to main's
version the next time that boot connects. A recipe with its own name is left alone, and so is
anything the phone didn't put there. Sync deletes only patterns it synced earlier that main has
since dropped. Each boot has 16 upload slots, and every pattern on main takes one, built-ins too.

The desktop app doesn't sync, so a recipe you're trying from the designer stays put.

## Microphone calibration

Open **Audio**, just above brightness on the Remote screen. With Both chosen, pick which
boot's microphone to tune. Pause the music and keep that boot still, then tap **Calibrate
quiet**. After it finishes, resume music and adjust **Sensitivity** to set how easily the bar
starts and fills. The boot saves both settings, shared by all its audio-reactive patterns.
Each boot is tuned separately. A boot's Diagnostics tab shows its saved quiet threshold and
sensitivity, plus a live waveform and a 15-second volume history in Debug output.

This needs protocol 4 firmware. The Audio panel explains when a boot needs an update or is
out of range, while pose and strip controls continue to work with their supported firmware.

## Run it

Use `bun run`, because a globally installed `bunx` can pick up an older Node than Capacitor
accepts (it needs Node 22, and Xcode 26 for iOS).

```bash
bash ../tools/setup-worktree.sh
bun run dev          # combined desktop app at http://localhost:5173
bun run test         # unit tests, no hardware needed
bun run typecheck
bun run storybook        # component and screen stories, http://localhost:6006
bun run build-storybook  # static Storybook in storybook-static/
```

## Automated checks

Run these from `app/` after the worktree setup above. None requires a connected boot,
an iPhone, or a developer membership.

```bash
bun run test                         # Vitest logic and protocol tests
bun run playwright install webkit    # once per Playwright version on a Mac
bun run test:e2e                     # all 15 phone journeys at both sizes
bun run test:e2e --grep @p0          # eight essential journeys
bun run test:e2e --grep @p1          # seven configuration and recovery journeys
bun run coverage                     # Vitest + both WebKit sizes, one HTML report
```

On Linux, install the browser and system dependencies with
`bun run playwright install --with-deps webkit`. Playwright builds the remote-only
bundle on port 5197 and the mobile Designer preview on port 5198. Each test gets fresh pretend boots at 375 × 667
and 430 × 932. Use `--project=small` or `--project=large` to run one size.

| Suite | What it checks |
| --- | --- |
| [Remote](e2e/remote.e2e.ts) | Discover and label boots, target Both or one side, drag brightness, restore power, handle an offline boot and a failed save |
| [Configuration](e2e/configuration.e2e.ts) | Brightness cap, successful and failed pose captures, strip layout, microphone tuning and older firmware |
| [Mobile Designer](e2e/designer.preview.ts) | Side controls, simulated audio, editing layers, undo, live targets and one-time sends |
| [Pattern sync](e2e/sync.e2e.ts) | Deliver a catalog while another pattern runs, handle a full boot and keep controls working |

The browser tests use the regular remote and its command queues. The pretend boots
answer those commands in memory. Sync tests serve a small catalog compiled from the
repo's recipes. The mobile Designer uses the preview catalog. Other Remote tests simulate an unavailable catalog.

Open `coverage/index.html` to see which lines and branches ran across both Vitest
and WebKit. The report covers `app/src`, including untouched files, and excludes
tests, Storybook, and type declarations. It measures the remote separately from
the Swift shell, firmware and source files outside `app/src`. The coverage command
collects both the native Remote and mobile Designer journeys in separate builds
under `output/coverage-phone/` and `output/mobile/`.

On pull requests and pushes to `main`, open the Test workflow's run summary for
coverage by area. Follow **Download the coverage report** to get the
`remote-coverage` artifact, unzip it and open `index.html`. The same table is
available locally in `coverage/summary.md`. For a failed browser journey,
open its `trace.zip` from `output/playwright/` or the `remote-failure-traces` artifact
with `bun run playwright show-trace <path-to-trace.zip>`.

### Local iOS smoke test

CI builds the iPhone web bundle and runs the phone journeys in WebKit. For changes
to the packaged app, run `bun run test:ios` from `app/` **after the other checks
pass**. This is a local check for changes such as startup, Capacitor plugins,
bundled assets or boot discovery. It needs a Mac, Xcode and an installed iOS
Simulator runtime.

The [smoke test](ios/App/AppUITests/RemoteSmokeTests.swift) syncs Capacitor,
builds and launches the app on a temporary iPhone simulator, opens Add, chooses
Bluetooth and checks that both pretend boots appear. The script removes the
temporary simulator on exit and leaves existing simulators alone.

### Test speed

The Test workflow updates one performance comment on each same-repository pull
request. The Actions summary and `test-speed-v2` download are available on forks
too. The two-minute target is advisory. Green means under 90 seconds, yellow
means 90–120 seconds, and red means over two minutes.

- **All jobs** measures elapsed time from the first test job starting to the last
  finishing, including setup and builds. Reporting and queue time before the
  first job starts are excluded. Cumulative time adds the five suite steps, so
  simultaneous tests can contribute more than once.
- **Main median** uses up to five recent successful pushes to `main` with matching
  speed artifacts. A dash means there is no comparison or no measurable change.
  The report also tracks the share of up to 20 recent successful PR runs that
  met the two-minute target. The goal is 95%.
- **Slowest tests** lists the five longest Vitest and Playwright cases, plus up
  to five other regressions. An increase must reach both 20% and one second for
  individual tests, or 20% and five seconds for suites and jobs, to get a warning.
  The download includes individual timings in `speed.json`.

Run `python3 -m unittest discover -s tools/ci` from the repo root to check the
report logic without GitHub or a simulator.

### Physical checks before a release

Use the installed iPhone app and both powered boots. These checks cover the radio,
the physical sensors and the lights that the automated tests simulate.

- Confirm Bluetooth permission, discovery, labels and real Blink identification.
- Change patterns, brightness and power on one boot and on both. Check the strips.
- Power-cycle one boot. Check the other stays responsive, then verify reconnection and saved settings.
- Lock and unlock the phone, then quit and relaunch the app with internet access off and Bluetooth on.
- Check tilt, stomps and microphone response on the boots.

## Trying the remote

### Theme and controls

Open [Theme → Firewalker → Overview](http://localhost:6006/?path=/story/theme-firewalker--overview)
in Storybook to try the controls and see the palette. Use the **Night** toolbar menu to
preview Daylight on any story. The desktop and iPhone builds both select Night in
`index.html`, including sheets that Radix renders outside the app root.

Remote and Designer share shadcn/ui with Radix and Tailwind v4. Edit shared colors, fonts
and radii in `src/ui/base.css`. The remote and designer each scope screen layout and custom
visuals in their own `src/ui/styles.css`. Storybook's
[Designer group](http://localhost:6006/?path=/story/designer-screens--editor) uses simulated
audio and boots with an in-memory recipe library.

Use the shared controls in `src/ui/components/` for screens. Their editable shadcn sources
live in `src/ui/components/primitives/`. From `app/`, run `bunx --bun shadcn@latest info` to
list installed components or `bunx --bun shadcn@latest add <component> --dry-run` to preview
an addition. Check local variants and touch sizes before updating an existing primitive.
Keep remote stories alongside their controls and designer stories in `src/desktop/stories/`.

### In Chrome with pretend boots

Open <http://localhost:5173/?boot=fake&paired=1>. These options set up a scenario:

| Option | What it does |
| --- | --- |
| `paired=1` | Skips Find boots, with both boots already labeled |
| `patterns=6` | Gives the boots more patterns |
| `mismatch=1` | Right lacks the last pattern |
| `proto=0` | Firmware too old for this app |
| `sensor=missing` | Right's motion sensor is unavailable |
| `save=fail` | Left's flash writes fail |
| `offline=1` | Right is out of range |
| `access=lost` | The browser lost access to both, as a reload can do |
| `capture=moving` | Left moves during every capture |
| `usb=1` | Offers Add over USB beside Bluetooth, as a desktop browser does |
| `usb=busy` | The same, but another program has the boot's USB port |
| `slots=4` | Each boot has only 4 upload slots, to see the "out of pattern slots" notice |
| `versions=1` | Each boot's firmware reads only recipe version 1, to see the "needs a firmware update" notice |

With `bun run dev:native`, pattern sync runs against these pretend boots. Chrome can't download the
CDN's catalog, which has no CORS headers, so the dev server serves one built live from `patterns/`
at `/catalog.json`. The iOS Simulator downloads the real one.

### In Chrome with real boots

Open <http://localhost:5173> in Chrome, not Safari, which has no Web Bluetooth. Allow Chrome
under macOS Settings, Privacy & Security, Bluetooth. Chrome shows its own picker, one boot
per tap. After a page reload, a banner offers Reconnect, which asks you to pick each boot once
and keeps its label. To skip that, turn on
`chrome://flags/#enable-web-bluetooth-new-permissions-backend` (`arc://flags` in Arc), and boots
reconnect by themselves.

Each boot holds one connection at a time, so a boot connected to the Mac is invisible to
the iPhone until the Mac lets go.

### In Chrome over USB

Plug a boot into the computer, open <http://localhost:5173> in a Chromium desktop browser, and
tap Add over USB on Find boots. The browser's picker only lists boots. Picking one asks the boot
for its name and then lets go of the port, and labeling it Left or Right connects to it. A saved
boot reconnects by itself after a reload, and reconnects when you plug it back in.

You can mix the two, with one boot on USB and the other on Bluetooth. Labeling a boot's USB row
moves that boot to USB, and it keeps its side and your name for it.

Only one program can use a boot's USB port, so the app, `./cli`, and `pio device monitor` block
each other. While something else has the port, the app shows the boot as reconnecting and picks
it up once the port is free. Flashing over SWD doesn't need the port, so it works alongside the
app.

Safari and Firefox have no Web Serial, so they can't do this. The browser pane in the Claude
app shows the buttons, but it has no USB picker, so Add over USB stops at "No boot picked".

### In the iOS Simulator

The Simulator has no Bluetooth, so the app uses pretend boots there and says so on screen.
It needs Apple's iOS platform, once:

```bash
xcodebuild -downloadPlatform iOS
```

Then run this and pick a simulator:

```bash
bun run ios
```

### On an iPhone

1. Sign in to Xcode under Settings, Accounts. A free Apple ID works.
2. Plug in the phone and turn on Developer Mode under Settings, Privacy & Security.
3. Run `bun run sync`, then open `ios/App/App.xcodeproj` in Xcode.
4. Choose your team under the App target's Signing & Capabilities, pick your phone, and
   press Run.
5. The first time, trust your developer profile under Settings, General, VPN & Device
   Management.

**A free Apple ID's build stops launching after 7 days,** until you rebuild it from the Mac.
The boots keep working, but you'd have no remote, so go paid before you rely on it away from
home.

## Using it

- **Navigation:** Remote and Boots are the icon pills beside the logo.
- **Boots:** lists your saved and selected boots. Add opens a sheet to choose USB or
  Bluetooth; Cancel returns to the list. Tap a boot to open its own screen.
- **A boot's screen:** the compact header shows its identifier, connection, Rename, and Blink.
- **Configuration:** choose Left or Right in Side to enable the other controls and Diagnostics. The
  labels live on this phone, because both boots run the same firmware. Choosing the
  other boot's side swaps the two. Poses and Strip buttons open their own calibration
  sheets. Forget stays at the very bottom. Everything here is for that one boot,
  whichever side it's on. A boot that isn't labeled yet can blink and pick a side, and
  calibration waits until it does.
- **Diagnostics:** streaming starts when the tab opens and stops when it closes. Debug
  output appears above Last report: Tilt, a 15-second acceleration history with vertical
  stomp markers, a 15-second audio volume history on a fixed 0–100% scale, the audio waveform,
  and the motion numbers. Each history point is a report received from that boot. The initial
  motion sample establishes a fresh baseline instead of marking an older impact as a new stomp.
- **Remote:** Both, Left, or Right chooses what a tap controls. A single-boot tab never
  touches the other boot.
- **Brightness cap:** the Cap toggle beside the brightness percent. With it on, 100% is the
  soft cap of 96, which keeps a USB-fed strip inside what USB gives. With it off, full white
  can draw about 1 A, and the slider marks the levels past the cap. Each boot remembers it.
- **Poses sheet:** do this wearing the boots. Neutral with your weight even, heel down with
  toes up, toe down with heel up, each as far as you want the full effect. Stay in the pose
  for the two seconds after the countdown. A little wobble is fine. Heel and toe are optional,
  but neutral alone doesn't tell the boot which way your foot points, so capture at least one.
  Saved rows are green, with the angle before Saved. Tap the small × at the right to clear a pose. Heel and toe clear separately;
  clearing neutral resets all poses so you can start over. Changes save on the boot and
  keep strip and audio settings.
  Clearing poses requires current boot firmware (protocol 5).
  Capturing poses requires protocol 6's 3D mounting calibration. The app shows an
  update message on older firmware instead of sending captures to its fixed-axis calibration.
- **Strip sheet:** tells the boot how long its strip is and where the toe and heel
  are, while you look at the strip. The strip shows all three at once: a
  blue line for the LED count, one yellow pixel at the toe, and one purple pixel at the heel.
  Slide until the blue reaches the end, then move each marker to the right spot. The minus and
  plus buttons land on the exact pixel, and each change saves on the boot.

## Troubleshooting

| What you see | Try this |
| --- | --- |
| A boot isn't listed | It's connected to something else, or it's off. Disconnect the other device. |
| Chrome's picker stays empty or closes by itself | Allow Chrome under macOS Settings, Privacy & Security, Bluetooth, and keep its window in front. |
| Reconnecting never finishes | Check the boot has power, and that nothing else is connected to it. |
| "It kept moving" every time | A capture collects for two seconds and tolerates a wobble, but not rocking back and forth. Settle into the pose before the countdown ends. |
| "Couldn't open that boot's USB port", or a USB boot stuck reconnecting | Something else has the port. Run `lsof /dev/cu.usbmodem*` to see what, and close it. |
| "That board didn't answer" | It's plugged in but isn't running the app, such as after a bench build. Flash it with `pio run -e final_app -t upload`. |
| "Update this boot's firmware" or "Needs a firmware update" | That boot's firmware is too old for this app or doesn't have that pattern. Flash the current build. |

## How it's organized

| Path | What's there |
| --- | --- |
| `src/core/protocol.ts` | Command spellings and reply parsing. Pure code. |
| `src/core/boot.ts` | One boot's connection, command queue, and last report |
| `src/core/boots.ts` | The pair: labels, the Both tab, and pattern tiles |
| `src/core/calibration.ts` | Pose labels, capture instructions, and failure messages |
| `src/core/stripSetup.ts` | Where the LED count, toe, and heel sliders can land |
| `src/core/patternNames.ts` | Friendly names, with generated ones for new patterns |
| `src/core/catalog.ts` | Reads and checks the pattern catalog. Pure code. |
| `src/core/patternLibrary.ts` | The phone's patterns: main's from the catalog, cached, with an origin each |
| `src/core/syncPlan.ts` | What pattern sync uploads, deletes, and skips on one boot. Pure code. |
| `src/core/patternSync.ts` | Runs pattern sync on each boot as it connects |
| `src/transport/catalogFetch.ts` | Downloads the catalog, through native HTTP on a phone |
| `src/transport/fakeRecipes.ts` | Recipe slots for pretend boots |
| `src/transport/transport.ts` | The seam between the app and the boots |
| `src/transport/ble.ts` | The real radio, for iOS and Chrome |
| `src/transport/usb.ts` | A boot plugged in over USB, for desktop browsers |
| `src/transport/browser.ts` | Offers Bluetooth and USB together in a desktop browser |
| `src/transport/fakeBoot.ts` | A pretend boot speaking the real protocol |
| `src/transport/setup.ts` | Chooses real or pretend boots at startup |
| `src/ui/` | The screens: Remote, Boots, and one boot's detail screen |
| `src/ui/base.css` | Shared shadcn theme, Tailwind setup and scoped control defaults |
| `src/ui/components/` | The remote controls and their Storybook stories |
| `src/ui/components/primitives/` | shadcn/ui source and Firewalker variants, configured in `components.json` |
| `src/desktop/stories/` | Designer screen and component stories with isolated fixtures |
| `resources/app-icon/` | Draws the iPhone app icon and launch screen |

Adding a pattern takes no app change: merge it into `patterns/` on `main`, pattern sync puts it
on the boots, and a tile appears with main's description. Add it to `patternNames.ts` when you
want a nicer name or a shorter description.

The desktop frame is `src/desktop/App.tsx`. `SharedBootConnections` adapts the shared
`BootsStore` for the designer, and `BootClient.runExclusive` holds its command queue
for each recipe exchange. `build/desktop.ts` supplies local file endpoints and emits
`patterns.json` for hosted builds. `src/native.tsx` is the remote-only iPhone entry.
