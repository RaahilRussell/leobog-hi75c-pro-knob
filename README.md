# LEOBOG Hi75C Pro knob LED control

Set the brightness of each of the four lights inside the volume knob over USB.

[**Download ZIP**](https://github.com/RaahilRussell/leobog-hi75c-pro-knob/archive/refs/heads/main.zip) · Windows · Wired USB · Tested on one Hi75C Pro

If this helped you, a ⭐ on GitHub would be appreciated.

## Use the lights

1. Extract the ZIP. **Stock keyboard?** [Install the patch](#first-time-setup) before connecting.
2. Open **Knob.html** in Chrome or Edge. Click **Connect** and select your keyboard.
3. Pick a preset or move the sliders, then hit **Apply**. **Master** dims all four together. **Factory effects** gives control back to the keyboard.

| Knob from your seat | Left | Right |
| --- | --- | --- |
| Top | 🔵 Blue | 🟣 Purple |
| Bottom | 🟢 Green | 🔴 Red |

Each corner has a fixed color. For clean purple, light just the top right. Red and blue show up as separate patches.

## First-time setup

> **Experimental.** A failed flash can brick your keyboard. A backup only helps if the board still accepts firmware updates. Skip this if you can't risk losing the board.

1. Install [Python 3](https://www.python.org/downloads/windows/) and run `python -m pip install hidapi`. Put `sinowisp.exe` beside **Setup.cmd** or on PATH. Use a [sinowisp build with the Hi75C Pro profile](https://github.com/karstx/sinowisp). If building with Rust, run `cargo build --release` in that checkout and use `target/release/sinowisp.exe`.
2. Plug in one Hi75C Pro by USB and close other lighting apps. Run **Setup.cmd** and choose **install**.
3. Setup checks the firmware and bootloader and compares two backups. Keep the printed backup folder. If any check fails, stop.
4. Type **FLASH** to proceed. Keep the board plugged in and the computer awake through verification. Test typing, then open **Knob.html**.

## Download again or reflash

- **Lost the controller?** [Download the ZIP again](https://github.com/RaahilRussell/leobog-hi75c-pro-knob/archive/refs/heads/main.zip), extract it and open **Knob.html**. No reflash needed.
- **Back on stock firmware?** Run **Setup.cmd → install** again. It skips the write if this patch is already installed.
- **Return to stock?** Choose **revert** and pick the original `before.bin` from your first install under `%USERPROFILE%\Hi75C-backups`. This restores stock code and keeps current settings. For a clean reinstall, verify stock operation before running **install** again.

## Prefer the terminal?

```console
python knob.py 0 96 0 0
python knob.py --restore
```

The first command lights purple. Values run from 0 to 255 in **blue, purple, green, red** order. The second restores factory effects.

## How it was found

USB lighting commands changed the keys but left the knob alone. Tracing the knob button in the factory firmware led to a separate routine that writes four brightness values. Testing one output at a time revealed the corner map above.

The patch sends those levels through the existing USB lighting interface. It builds locally from your own firmware. The patch and corner map were tested on hardware. The packaged installer and browser controls were checked offline only.
