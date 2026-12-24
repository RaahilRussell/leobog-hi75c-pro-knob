# LEOBOG Hi75C Pro · Studio and knob lights

**⭐ If this helps your keyboard, please star the repo at the top of the page. It helps other Hi75C Pro owners find it.**

Remap keys, change the lighting and control the four lights under the volume knob. Pick the download that fits:

| | Download | What you get | Firmware update |
| --- | --- | --- | --- |
| **Full keyboard app** | [**Hi75C-Studio.exe**](https://github.com/RaahilRussell/leobog-hi75c-pro-knob/releases/download/windows-26/Hi75C-Studio.exe) | Windows app for keys, lighting, knob lights and themes | Only for the knob lights |
| **Knob lights only, first time** | [**Hi75C-Windows.zip**](https://github.com/RaahilRussell/leobog-hi75c-pro-knob/releases/download/windows-26/Hi75C-Windows.zip) | Knob app plus the firmware setup | Yes, [read this first](#knob-lights-first-time-setup) |
| **Knob lights only, already patched** | [**Hi75C.exe**](https://github.com/RaahilRussell/leobog-hi75c-pro-knob/raw/refs/heads/main/Hi75C.exe) | Just the four sliders for Windows | Already done |
| **Full keyboard app, Mac or Linux** | [**Hi75C-Studio.zip**](https://github.com/RaahilRussell/leobog-hi75c-pro-knob/raw/refs/heads/main/Hi75C-Studio.zip) | The same app as a page for desktop Chrome or Edge | Only for the knob lights |

> [!CAUTION]
> **LEOBOG Hi75C Pro ONLY.** Check the label on your keyboard first. If it says **Hi75**, **Hi75C** without **Pro**, or anything else, stop. Installing the wrong firmware can permanently disable your keyboard.

## Hi75C Studio

<img src="studio-preview.png" width="820" alt="Hi75C Studio in its blue-black theme, showing the keyboard lit in soft blue above the key painting controls">

- **Keys** · Remap any key, the Fn layer or the knob press, including shortcuts like Ctrl + C.
- **Lights** · Choose a built-in effect or drag across the keyboard to paint each key.
- **Knob** · Mix the four knob lights live. Needs the firmware update below.
- **Look** · Six themes, including blue-black, black and white, and light. Adjust the hue, color, darkness, contrast and glow, then put the same look on your keys.
- **Backup** · Keep several named setups, or save one to a file and load it again later.

### Start

1. Download [Hi75C-Studio.exe](https://github.com/RaahilRussell/leobog-hi75c-pro-knob/releases/download/windows-26/Hi75C-Studio.exe) and open it on 64-bit Windows 10 or 11. There is nothing to install. The app is unsigned, so Windows may show a warning. Choose **More info → Run anyway** if you trust this download.
2. Close the LEOBOG software and plug the keyboard in by USB. Studio connects by itself.
3. Open **Backup** and download a copy before changing anything.
4. Make a change, then click **Save to keyboard**.

> [!NOTE]
> Studio works over USB. Wireless, macros, sleep and debounce settings are not included. Some effect names may differ from the ones LEOBOG uses.

**Undo last save** puts back your previous keys and lighting until you unplug the keyboard or close the app. Studio also reads every save back and tries to restore the old settings if they don't match. It never writes firmware.

If Studio doesn't recognize your keyboard, it asks whether you're sure. You can continue once, stop it asking, or just look around. Turn the question back on under **Backup**.

If remapped keys do nothing, press Fn + W to leave Mac mode. To factory reset the keyboard, hold Fn + Esc for 3 seconds. On a Mac or Linux, extract Hi75C-Studio.zip, open the page in Chrome or Edge and click **Connect**. Linux may also need permission to access the USB device.

## Knob lights only

Each slider controls one corner, and you can see the brightness change as you drag.

<img src="preview.png" width="300" alt="Windows controller showing the knob from above with blue and purple at the top, green and red below, and four matching sliders">

## Knob lights: first-time setup

> [!IMPORTANT]
> **Run Check-Compatibility.cmd before Setup.cmd.** Extract the whole ZIP first. Confirm the physical label, then type `READ`. Expect **two keyboard restarts** and no firmware writes. Only install after **Compatible for installation** or **Compatible for update**. If the checker is missing or fails, stop.

Your keyboard needs a **one-time firmware update** before the sliders can control the knob. Connect your Hi75C Pro to your Windows PC using a USB cable. Everything you need is in the Windows ZIP. No Python, Rust or build tools to install.

> [!WARNING]
> **Before you start, confirm the label says Hi75C Pro.** A failed update can permanently disable the keyboard, even with a backup. The patch is experimental. Its first version has been tested on one keyboard. The new launcher still needs Windows hardware testing.

### 1. Check your PC and keyboard

1. [Download Hi75C-Windows.zip](https://github.com/RaahilRussell/leobog-hi75c-pro-knob/releases/download/windows-26/Hi75C-Windows.zip). Choose this file if you see several downloads on GitHub.
2. Right-click the ZIP in **Downloads** and choose **Extract All → Extract**. Open the **Hi75C-Windows** folder and keep everything inside together.
3. On 64-bit Windows 10 or 11, connect laptop power, prevent sleep and close lighting apps. Connect one wired Hi75C Pro. Open **Check-Compatibility.cmd**. If it is missing, stop and get the new ZIP.
4. The first three PASS lines cover Windows, backup storage and USB access. **They do not confirm firmware compatibility.** Type `READ` to save two full firmware backups. Keep USB connected through two brief restarts. The checker compares both files and checks known SHA-256 hashes for the bootloader, fixed data and application code. It stops early on an unsupported first read.
5. Save the entire backup folder separately. **Compatible for installation** means recognized stock firmware. **Compatible for update** means you have the first version of the patch. **Already running this patch** means skip installation and open Hi75C.exe. For any other result, stop and keep the backups.

### 2. Install the patch once

Open **Setup.cmd**. No separate backup command is needed. Installation repeats the backup checks, so expect four additional restarts. Passing the checks cannot guarantee recovery or rule out every hardware revision.

Keep the PC awake and the keyboard plugged in throughout the update.

| When you see | What to do |
| --- | --- |
| `Enter backup, install, or revert` | Type `install` and press **Enter**. |
| Restarts 1 and 2 | Wait while setup makes and checks your backup. The lights and typing will briefly stop each time. |
| `Type FLASH to install` | Wait for typing to return. Type `FLASH` in capitals and press **Enter** to write the patch. Pressing Enter alone cancels. |
| Restarts 3 and 4 | Leave the cable connected while setup writes and checks the update. |
| `Verified. Test typing and the knob before continuing.` | Test typing, then open the lighting app below. |

**Keep your original backup.** Open **Start.cmd** and press **3** to find it. Save the entire folder from your first install, including `before.bin`.

### Updating from the first version

The first version of the patch let the knob flash its factory effect for a moment whenever the key colors changed. The new one keeps your knob levels until you click **Factory effects** or fully power off the keyboard. Studio and the knob app work with both.

The update is optional and carries the same risk as the first install. Run **Check-Compatibility.cmd**. If it says **Compatible for update**, open **Setup.cmd** and type `install`. Setup recognizes the first version and keeps your settings. You don't need your old backup file, but keep it anyway.

> [!WARNING]
> The new version has been checked in an 8051 emulator, not yet on a physical keyboard. It is only in the source for now. The Windows downloads above still contain the first version.
>
> Once you have the new version, don't use an older ZIP to check or revert it. The older setup doesn't recognize it.

The knob now keeps its levels after you close the app, even if Studio shows the knob switch as off. To give it back, click **Factory effects** in the knob app, or turn the knob switch in Studio on and then off. LEOBOG's own software can't release it.

If setup says **Already running this patch**, skip straight to the app. If it reports an error or the keyboard keeps restarting after setup closes, stop and keep your backups. Don’t repeat the update.

## Knob app: daily use

Open **Hi75C.exe** in the extracted folder, click **Connect** and confirm that the patch is installed. Your knob immediately takes on the colors shown in the preview.

Drag a slider from **0** (off) to **255** (full brightness). Looking down at the knob, blue and purple are on top, green and red below. Click **Factory effects** to give control back to the keyboard. Moving a slider resumes manual control.

**Already patched or using a new PC?** [Download Hi75C.exe for Hi75C Pro only](https://github.com/RaahilRussell/leobog-hi75c-pro-knob/raw/refs/heads/main/Hi75C.exe). The patch stays on the keyboard. You can skip setup entirely.

## Help

<details>
<summary><strong>Setup asks me to install Python or Rust</strong></summary>

You have the source code. Use the **Hi75C-Windows.zip** download at the top of this page and extract it into a new folder. Read **CHECK-FIRST.txt** and run **Check-Compatibility.cmd** there.

</details>

<details>
<summary><strong>I want to remove the patch</strong></summary>

Close lighting apps and connect one Hi75C Pro by USB. Open **Start.cmd → 3** and find the original `before.bin` from your first install. Open **Setup.cmd** and enter `revert`. After the two backup restarts, drag the original file into the window and press **Enter**. Confirm with `FLASH` only if all checks pass.

Keep the PC awake and USB connected through two more restarts. Wait for the final **Verified** message. This restores the original code while preserving current settings.

</details>

<details>
<summary><strong>How the four LEDs were found</strong></summary>

The knob started as a black box. USB commands changed the keys, but even a full keyboard lighting update left the knob untouched. Holding the knob changed its lighting without a USB message, pointing to the keyboard's own firmware.

Tracing the button in the 8051 firmware led to a separate lighting routine at `0x4402`. The normal renderer skips two matrix positions, 41 and 47. The knob routine writes three brightness values at the first position and one at the second. Activating each output alone revealed **blue upper left, purple upper right, green lower left and red lower right**.

The patch recognizes a tagged USB lighting report and routes four levels to those outputs. The levels are kept in spare memory, because the next key colors overwrite the report they came in. It changes 173 bytes locally. No factory firmware is distributed.

</details>

<details>
<summary><strong>For developers · Source, builds and tests</strong></summary>

[Launcher](Start.cmd) · [Dependency setup](prepare.py) · [Backup and verification](setup_knob.py) · [Firmware changes](patch.py) · [Windows build workflow](.github/workflows/windows.yml)

- **Flasher** · Download [the tested sinowisp 2.0.0 source ZIP](https://github.com/karstx/sinowisp/archive/80c82fb73feefac372708b5fabd4631201a160db.zip) and extract it. With [Rust](https://rustup.rs/) installed, open PowerShell in the folder containing `Cargo.toml` and run `cargo build --release --locked`. Copy `target/release/sinowisp.exe` into the setup folder. The launcher automates this build when it cannot find the executable. Setup checks for the device profile, but does not verify which flasher build you supply.
- **Windows app** · Unsigned, built from [Knob.cs](Knob.cs). To build in PowerShell on 64-bit Windows, run `& "$env:windir\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /target:winexe /optimize+ /out:Hi75C.exe Knob.cs`.
- **Alternatives** · Open [Knob.html](Knob.html) locally in Chrome or Edge, or run `python knob.py 64 64 64 64` with hidapi. Channel order is blue, purple, green, red.
- **Hi75C Studio** · Source is in [studio](studio). It has no dependencies. Run `node build.mjs` there to rebuild the page and ZIP, `npm test` for protocol and contrast tests, or `python test/ui.py` for browser tests with Playwright. On Windows, `studio/windows/build.ps1` builds and self-tests the app.
- **Studio and the knob patch** · A report tagged `KNB` carries the levels in LED slots 29, 41 and 47, which have no key above them. It leaves the keys alone. The patch keeps the levels until a `KNR` report or a full power cycle. On a charged battery, unplugging USB may not be enough. The first version of the patch read them from the last USB report instead, so any later report took the knob back. Studio still resends the levels after every read, save or live color update, which keeps it working with both.
- **Testing** · [test_hooks.py](test_hooks.py) runs the patch's code in a small emulator. Stock restore and reinstall of the first version passed byte-for-byte checks on one board. The updated checks also recognized the installed patch and skipped rewriting it. Run `python -m unittest discover -v` with Python 3.11+ and `node test_web.js` with Node 18+ for offline tests. [GitHub Actions](../../actions/workflows/windows.yml) also compiles and tests Windows report generation and checks that the packaged checker rejects a missing keyboard. Tests use synthetic firmware and simulated devices. They do not exercise physical flashing or the full GUI.

</details>

## License

[MIT](LICENSE) © 2026 Raahil Russell. It covers the code in this repository. Licenses for bundled components come with each download, and in Studio under **Backup → Licenses**. The MIT license does not cover LEOBOG's firmware, which is not included. This is an unofficial project, not affiliated with or endorsed by LEOBOG.
