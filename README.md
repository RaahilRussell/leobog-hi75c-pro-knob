# LEOBOG Hi75C Pro · Knob lights

> [!CAUTION]
> **LEOBOG Hi75C Pro ONLY.** Check the model label on your keyboard before downloading. If it says **Hi75**, **Hi75C** without **Pro**, or anything else, do not run setup. If you’re unsure, stop. Installing the wrong firmware can permanently disable your keyboard.

Adjust the four lights under your volume knob independently. Each slider controls one corner, and you can see the brightness change as you drag.

[**Download for Hi75C Pro only · Windows ZIP**](https://github.com/RaahilRussell/leobog-hi75c-pro-knob/archive/refs/heads/main.zip) · [Already installed the patch?](#daily-use)

<img src="preview.png" width="300" alt="Windows controller showing the knob from above with blue and purple at the top, green and red below, and four matching sliders">

## First time? Start here

Your keyboard needs a **one-time firmware update** before the sliders can control the knob. Connect your Hi75C Pro to your Windows PC using a USB cable. You’ll also need internet access for setup. The launcher handles the commands for you.

> [!WARNING]
> **Before you start, confirm the label says Hi75C Pro.** A failed update can permanently disable the keyboard, even with a backup. The patch is experimental and has been tested on one keyboard. The new launcher still needs Windows hardware testing.

### 1. Download and open setup

1. [Download the ZIP](https://github.com/RaahilRussell/leobog-hi75c-pro-knob/archive/refs/heads/main.zip). In **Downloads**, right-click the ZIP and choose **Extract All → Extract**.
2. Open the extracted folder until you see **Start.cmd**. If Windows hides extensions, look for **Start** with the type **Windows Command Script**.
3. Double-click **Start.cmd**. A black menu opens. Press **2** for setup.

### 2. Follow the prompts

If a download page opens, install the tool it asks for, then **reopen Start.cmd and press 2**. You may need to do this twice.

- **Python** → Install [Python 3 for Windows](https://www.python.org/downloads/windows/). If offered, check **Add Python to PATH**.
- **Rust** → Run the [Rust installer](https://rustup.rs/). Install the Visual Studio C++ build tools if prompted, then finish Rust setup.

When you see **Press Enter to continue**, press **Enter**. Leave the window open while it prepares the USB tools. This can take several minutes. When you see `Enter backup, install, or revert`, you’re ready.

### 3. Install the patch once

Close any keyboard lighting apps. Connect **one Hi75C Pro** by USB. Keep the PC awake and the keyboard plugged in throughout the update.

| When you see | What to do |
| --- | --- |
| `Enter backup, install, or revert` | Type `install` and press **Enter**. |
| Restarts 1 and 2 | Wait while setup makes and checks your backup. The lights and typing will briefly stop each time. |
| `Type FLASH to install` | Wait for typing to return. Type `FLASH` in capitals and press **Enter** to write the patch. Pressing Enter alone cancels. |
| Restarts 3 and 4 | Leave the cable connected while setup writes and checks the update. |
| `Verified. Test typing and the knob before continuing.` | Test typing, then open the lighting app below. |

**Keep your original backup.** Open **Start.cmd** and press **3** to find it. Save the entire folder from your first install, including `before.bin`.

If setup says **Already running this patch**, skip straight to the app. If it reports an error or the keyboard keeps restarting after setup closes, stop and keep your backups. Don’t repeat the update.

## Daily use

Open **Hi75C.exe** in the extracted folder, click **Connect** and confirm that the patch is installed. Your knob immediately takes on the colors shown in the preview.

Drag a slider from **0** (off) to **255** (full brightness). Looking down at the knob, blue and purple are on top, green and red below. Click **Factory effects** to give control back to the keyboard. Moving a slider resumes manual control.

**Already patched or using a new PC?** [Download Hi75C.exe for Hi75C Pro only](https://github.com/RaahilRussell/leobog-hi75c-pro-knob/raw/refs/heads/main/Hi75C.exe). The patch stays on the keyboard. You can skip setup entirely.

## Help

<details>
<summary><strong>I want to remove the patch</strong></summary>

Close lighting apps and connect one Hi75C Pro by USB. Open **Start.cmd → 3** and find the original `before.bin` from your first install. Reopen **Start.cmd → 2**, follow the preparation prompts and enter `revert`. After the two backup restarts, drag the original file into the window and press **Enter**. Confirm with `FLASH` only if all checks pass.

Keep the PC awake and USB connected through two more restarts. Wait for the final **Verified** message. This restores the original code while preserving current settings.

</details>

<details>
<summary><strong>How the four LEDs were found</strong></summary>

The knob started as a black box. USB commands changed the keys, but even a full keyboard lighting update left the knob untouched. Holding the knob changed its lighting without a USB message, pointing to the keyboard's own firmware.

Tracing the button in the 8051 firmware led to a separate lighting routine at `0x4402`. The normal renderer skips two matrix positions, 41 and 47. The knob routine writes three brightness values at the first position and one at the second. Activating each output alone revealed **blue upper left, purple upper right, green lower left and red lower right**.

The patch recognizes a tagged USB lighting report and routes four levels to those outputs. It changes 140 bytes locally. No factory firmware is distributed.

</details>

<details>
<summary><strong>For developers · Source, builds and tests</strong></summary>

[Launcher](Start.cmd) · [Dependency setup](prepare.py) · [Backup and verification](setup_knob.py) · [Firmware changes](patch.py) · [Windows build workflow](.github/workflows/windows.yml)

- **Flasher** · Download [the tested sinowisp 2.0.0 source ZIP](https://github.com/karstx/sinowisp/archive/80c82fb73feefac372708b5fabd4631201a160db.zip) and extract it. With [Rust](https://rustup.rs/) installed, open PowerShell in the folder containing `Cargo.toml` and run `cargo build --release --locked`. Copy `target/release/sinowisp.exe` into the setup folder. The launcher automates this build when it cannot find the executable. Setup checks for the device profile, but does not verify which flasher build you supply.
- **Windows app** · Unsigned, built from [Knob.cs](Knob.cs). To build in PowerShell on 64-bit Windows, run `& "$env:windir\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /target:winexe /optimize+ /out:Hi75C.exe Knob.cs`.
- **Alternatives** · Open [Knob.html](Knob.html) locally in Chrome or Edge, or run `python knob.py 64 64 64 64` with hidapi. Channel order is blue, purple, green, red.
- **Testing** · Stock restore and reinstall passed byte-for-byte checks on one board. The updated checks also recognized the installed patch and skipped rewriting it. Run `python test_setup.py` for offline failure tests.

</details>
