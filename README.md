# VELOX

A static WebGL2 driving game. Serve the repository root over HTTP with a current browser and hardware acceleration.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open the root path on port 8000. GitHub Pages can serve the same files from the repository root without an install or build step. All module, font and image paths are relative. Three.js r174 and its addons are bundled locally in `js/engine.js`. See [third-party licenses](LICENSES.txt).

## Android

The [VELOX release](https://github.com/maksimdzundza336-png/-/releases/tag/VELOX) provides the debug APK after a successful build. It loads the same GitHub Pages game as the browser. The new package ID `com.velox.game` installs separately. Sync progress in your previous app before switching, then log in with the same account. Guest saves remain in the original app.

The launcher, browser and home screen use `icon.png`. The Android build uses `velox.svg` if the PNG is absent.

## First drive

Choose the Aureld Vela 36 or Kuro Sazan, then select the route name above the car list to open **Session setup**. Change traffic settings there or while paused. At 0% density the road is clear. In two-way mode, opposing traffic occupies the left lanes.

| Action | Keys |
| --- | --- |
| Start or restart | Enter |
| Accelerate, brake, steer | W, S, A, D or arrow keys |
| Handbrake | Space |
| Change camera or jump to a view | C or 1–7 |
| Look behind | Hold V |
| Cycle weather | L |
| Downshift or upshift in manual mode | Q or E |
| Traction control, high beams, hazards | T, F, Z |
| Mute, pause | M, Esc or P |

**Shop** opens tuning for an owned car or purchase details for a locked car. Each car has five tiers in each of five categories. The initial balance is $3,500. Close passes, speed, drafting and combos earn points. Every ten points pay $1. Ending a run banks its unpaid earnings.

Follow the blue service signs to the right. Slow below 43 km/h through the fuel bay to restore full integrity and bank earnings. Parking areas bank earnings without repairs. The first fuel bay is centered at 1.872 km and the first parking area at 4.032 km.

Scrapes cost integrity and break the combo. A direct traffic impact above 110 km/h relative speed or depleted integrity ends the run. The browser saves the current run, settings and garage in local storage for that site.

## Checks

With Node.js 22.7 or later, run `node --test tests/*.mjs` for the collision, route and economy tests. Node.js is only needed for these tests. Check rendering and audio in a WebGL2 browser. The simulation uses 120 Hz physics and targets 60 rendered frames per second. Graphics quality and adaptive resolution are in **Settings**.

## Language and cloud saves

Use **EN / UA** in the garage or Settings. Guest progress stays in this browser. Creating an account copies the guest garage, upgrades, preferences, best score and cumulative stats. Logging out restores the guest profile. Active driving checkpoints remain local.

Before deploying, run [supabase.sql](supabase.sql) in the dedicated project's Supabase SQL editor, including on existing installations. It adds `updated_at` and the `username_exists` check used by **Sign Up**. If existing names collide after trimming and lowercasing, the migration rolls back. Resolve those names before running it again.

Verify that no other policies allow access to another player's saves. Enable email/password sign-up and disable **Confirm email**. Usernames map to synthetic addresses, so email verification and password reset by email are unavailable. Only the publishable key belongs in the browser.
