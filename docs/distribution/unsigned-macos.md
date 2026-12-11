# Shipping a macOS app without an Apple Developer account

Extracted from real open-source projects that ship **unsigned** or **ad-hoc signed**
builds through GitHub Releases. No account, no notarization, no $99/year.

## Evidence

| Project | What it does | Proof |
|---|---|---|
| [gostonx/uninstally](https://github.com/gostonx/uninstally) | App uninstaller, own Homebrew tap | Cask `caveats`: "distributed ad-hoc signed (not notarized)… `brew install --cask --no-quarantine gostonx/tap/uninstally`" |
| [iDescriptor/iDescriptor](https://github.com/iDescriptor/iDescriptor) | Device manager, 175 MB DMG | `packaging/macos/dmg/deploy.sh`: `codesign --force --deep --sign -` when no identity is set; README documents `xattr -dr com.apple.quarantine /Applications/iDescriptor.app` |
| [HsOjo/UnlockerX](https://github.com/HsOjo/UnlockerX) | Lock/unlock utility | Dedicated README section "First Open (Unsigned App)" + `xattr` command |
| [I7T5/Edmund](https://github.com/I7T5/Edmund) | App uninstaller | README: System Settings → Privacy & Security → "Open Anyway", or `xattr -dr` |
| [cormiertyshawn895/Retroactive](https://github.com/cormiertyshawn895/Retroactive) | Runs old apps on new macOS | README: "not notarized… Open Anyway", plus "open source, examine the code" |
| [cormiertyshawn895/PixelPerfect](https://github.com/cormiertyshawn895/PixelPerfect) | Retina screenshot fix | Same "Open Anyway" + screenshot of the dialog |
| [hschmidt/EnvPane](https://github.com/hschmidt/EnvPane) | Env vars pref pane | `xattr -dr com.apple.quarantine ~/Downloads/EnvPane-0.8.dmg` **before** mounting |
| [rafaelSwi/MenuBarUSB](https://github.com/rafaelSwi/MenuBarUSB) | Menu bar USB eject | One line: Settings → Privacy & Security → Open Anyway |

For reference: Unsloth Desktop (`ai.unsloth.studio`, v0.1.932) **is** Developer ID signed
and notarized (Team `4RAD85856P`), so it is not an example of the unsigned path.

## The pattern (what all of them actually do)

1. **Ad-hoc sign every build — always.**
   `codesign --force --deep --sign - MyApp.app`
   Not optional: unsigned arm64 binaries are killed by the kernel on Apple Silicon.
   Ad-hoc is free, needs no certificate, and satisfies the loader.

2. **Universal DMG as the primary asset**, built in CI on a tag, SHA256 published
   next to it. (Unsigned apps rarely ship only a `.zip`; the DMG is the convention.)

3. **A README section titled "First launch" / "macOS says the app is damaged"** with the
   two routes, in this order:
   - System Settings → Privacy & Security → scroll → **Open Anyway** (current Apple flow,
     no more right-click → Open on recent macOS).
   - Terminal fallback: `xattr -dr com.apple.quarantine /Applications/MyApp.app`

4. **A Homebrew tap of your own, with a caveat that removes quarantine.**
   `brew install --cask --no-quarantine <user>/tap/<app>`
   `brew` downloads with `curl`, so the file never gets the quarantine attribute and
   Gatekeeper never blocks it. This is the smoothest install path without notarization.
   Official `homebrew/cask` requires Gatekeeper compliance, so stay in your own tap.

5. **Explain why in one sentence, in the README.** "This build is not notarized, so macOS
   warns on first launch. The app is open source — you can read every line and build it
   yourself." Every project above does this; it converts suspicion into trust.

6. **CI shape:** if signing secrets exist → Developer ID + notarize; if not → ad-hoc.
   One workflow, two branches, so adding a $99 account later is a config change, not a rewrite.

## What we copy verbatim

- ad-hoc sign in CI, universal DMG, `SHA256SUMS`
- own tap with `--no-quarantine` in the caveats
- README "First launch" section with Open Anyway + `xattr` fallback + screenshot
- no fake "it just works" claim anywhere
