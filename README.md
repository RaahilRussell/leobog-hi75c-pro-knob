# LEOBOG Hi75C Pro · Knob lights

The clear volume knob has **four LEDs**. Each lights a different corner in a fixed color. This Windows app lets you dim each one independently over USB, from 0 (off) to 255 (full brightness).

**Already patched?** Open [Hi75C.exe](https://github.com/RaahilRussell/leobog-hi75c-pro-knob/raw/refs/heads/main/Hi75C.exe) and click **Connect**. Skip setup.

**First install or maintenance** (Windows launcher awaiting hardware testing) · Extract the entire ZIP and double-click **Start.cmd**. Press **1** for lights, **2** for setup or **3** for backups.

- **Portable Windows ZIP** · From [Windows builds](https://github.com/RaahilRussell/leobog-hi75c-pro-knob/actions/workflows/windows.yml), open a successful run and download **Hi75C-Windows** under Artifacts while available. Sign in to GitHub first. Keep the included `_internal` folder. No separate Python or Rust installation required.
- **[Source ZIP](https://github.com/RaahilRussell/leobog-hi75c-pro-knob/archive/refs/heads/main.zip)** · Option 2 opens the download page for missing Python 3 or Rust tools. Install them with Windows C++ build tools as needed, then reopen **Start.cmd**. Press Enter to allow local dependency setup. It installs hidapi in `.setup-env` and builds the pinned sinowisp source unless you already supplied the executable beside setup or on PATH. The first build needs internet and may take several minutes.

<img src="preview.png" width="300" alt="Windows controller showing the knob from above with blue and purple at the top, green and red below, and four matching sliders">

## If you've never installed this patch

The factory firmware ignores normal lighting commands for the knob. You need to update the keyboard **once** before the app can control it.

> **Experimental · Tested on one Hi75C Pro over wired USB.** A failed flash can permanently disable the keyboard. Backups only help if USB programming still works. Do not use on a Hi75 or force a failed check.

> [!IMPORTANT]
> **Your keyboard will briefly turn off and reconnect 4 times during a full install or uninstall. This is expected.** The lights may go dark and typing may stop each time. Leave it plugged in and keep the PC awake.
>
> Restarts **1 and 2** happen while setup reads and checks your backup. Wait for the keyboard to come back before typing `FLASH`. Restarts **3 and 4** happen during writing and verification. Wait for **Verified** before unplugging.
>
> Expect only **2 restarts** if you choose backup, cancel at the `FLASH` prompt, or already have the patch installed when you choose install. Opening the lighting app causes **none**.

1. Close lighting apps and connect one wired Hi75C Pro. Open **Start.cmd** and press **2**.
2. Type `install` and press Enter. Keep the backup folder shown on screen.
3. If the checks pass, type `FLASH` and press Enter. Wait for **Verified**, then test typing before opening the app.

## Change the lights

Open **Hi75C.exe**, click **Connect** and confirm you installed the patch. The app applies the preview immediately. Drag any slider to adjust that corner live. The square shows the layout from your seat. The lights stay in their own corners, so mixing two channels can leave two visible colors.

- **Factory effects** returns control to the keyboard. Moving a slider resumes manual control.
- **New PC or lost the app?** Download just the EXE above. No Python, setup or reflash needed on an already patched keyboard.
- **Remove the patch** with **Start.cmd → 2 → revert**. Drag the original `before.bin` from your first install under `%USERPROFILE%\Hi75C-backups` into the prompt. Press Enter, then confirm with `FLASH`. This restores stock code while keeping current settings.

If setup reports an error, stop and keep the backups. Repeated restarts after setup exits are unexpected. Do not keep reflashing.

## How the four LEDs were found

The knob started as a black box. USB commands changed the keys, but even a full keyboard lighting update left the knob untouched. Holding the knob changed its lighting without a USB message, pointing to the keyboard's own firmware.

Tracing the button in the 8051 firmware led to a separate lighting routine at `0x4402`. The normal renderer skips two matrix positions, 41 and 47. The knob routine writes three brightness values at the first position and one at the second. Activating each output alone revealed **blue upper left, purple upper right, green lower left and red lower right**.

The patch recognizes a tagged USB lighting report and routes four levels to those outputs. It changes 140 bytes locally. No factory firmware is distributed.

## Tools and source

- **Flasher** · Download [the tested sinowisp 2.0.0 source ZIP](https://github.com/karstx/sinowisp/archive/80c82fb73feefac372708b5fabd4631201a160db.zip) and extract it. With [Rust](https://rustup.rs/) installed, open PowerShell in the folder containing `Cargo.toml` and run `cargo build --release --locked`. Copy `target/release/sinowisp.exe` into the setup folder. The source ZIP omits the flasher binary. Setup checks for the device profile, but does not verify which flasher build you supply.
- **Windows app** · Unsigned, built from [Knob.cs](Knob.cs). To build in PowerShell on 64-bit Windows, run `& "$env:windir\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /target:winexe /optimize+ /out:Hi75C.exe Knob.cs`.
- **Alternatives** · Open [Knob.html](Knob.html) locally in Chrome or Edge, or run `python knob.py 64 64 64 64` with hidapi. Channel order is blue, purple, green, red.
- **Testing** · Stock restore and reinstall passed byte-for-byte checks on one board. The updated checks also recognized the installed patch and skipped rewriting it. Run `python test_setup.py` for offline failure tests.

If this helped you, a ⭐ would be appreciated.
