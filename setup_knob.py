"""Local Windows setup. Never bundle a firmware image."""
from datetime import datetime
from hashlib import sha256
from pathlib import Path
import shutil
import subprocess
import tempfile
import time
import sys
from knob import target
from patch import STOCK, FIRST, PATCHED, candidate, stock_from

EXE = Path(__file__).resolve().with_name('sinowisp.exe')
if not getattr(sys, 'frozen', False) and not EXE.is_file() and shutil.which('sinowisp.exe'):
    EXE = Path(shutil.which('sinowisp.exe')).resolve()
BOOT = '0f8dc851d7a6eaedfba8aae7bda1ae2739f6d55fbe85f78f4c2261875f2edc6f'
DATA = '341fee0d03cd4aab31394d3f112887ebd84f3c350713f1a0302f4238b6815405'
ROOT = Path.home() / 'Hi75C-backups'
# Bytes that change for each allowed step. Anything else is refused before writing.
CHANGES = {'new': 173, 'update': 162, 'undo first': 140}

def check(ok, reason):
    if not ok:
        raise RuntimeError(reason)

def identify(full):
    check(len(full)==65536 and sha256(full[61440:]).hexdigest()==BOOT,
          'Unknown bootloader or incomplete read')
    # Only these two settings pages differed between observed stock images.
    check(sha256(full[0xb000:0xc600]+full[0xca00:0xf000]).hexdigest()==DATA,
          'Unrecognized data region. Stop here.')
    digest=sha256(full[:0xb000]).hexdigest()
    check(digest in (STOCK,FIRST,PATCHED), 'Unsupported firmware. No guessed offsets.')
    return digest

def connected():
    import hid
    check(not any(hid.enumerate(0x0603,pid) for pid in (0x1020,0x1021)),
          'An ISP device is already connected. Stop here.')
    boards=hid.enumerate(0x258a,0x010c)
    check(len(boards)==8 and sum(b'col05' in d['path'].lower() for d in boards)==1,
          'Expected one matching keyboard with eight HID collections.')
    paths = tuple(sorted(d['path'] for d in boards))
    check(len({p.lower() for p in paths}) == 8, 'Duplicate HID paths. Stop.')
    control = target()
    check(control in paths, 'Keyboard changed during detection.')
    return control, paths

def isp(action,path,identity):
    check(action in ('read','write'),'Unknown operation')
    check(connected()==identity,'USB device changed. Stopping.')
    options=['-s','full'] if action=='read' else []
    subprocess.run([str(EXE),action,'--retry','1','-d','leobog-hi75c-pro','--format','bin',*options,str(path)],check=True)
    time.sleep(3)
    check(connected()==identity,"Keyboard did not return as expected. Stop and keep backups.")

def tools_ready():
    check(sys.platform=='win32' and EXE.is_file(),'Place sinowisp.exe beside setup_knob.py on Windows.')
    help_text=subprocess.check_output([str(EXE),'read','--help'],text=True)
    check('leobog-hi75c-pro' in help_text, 'This sinowisp build lacks the required Hi75C Pro profile.')

def preflight():
    import hid
    import struct
    check(sys.platform == 'win32' and sys.getwindowsversion().major >= 10
          and struct.calcsize('P') == 8, 'Use 64-bit Windows 10 or 11.')
    tools_ready()
    print('PASS Windows and flasher profile')
    with tempfile.TemporaryFile(dir=ROOT) as probe:
        probe.write(b'backup check')
        probe.seek(0)
        check(probe.read() == b'backup check', 'Backup folder is not writable.')
    check(shutil.disk_usage(ROOT).free >= 1048576, 'Free at least 1 MiB for backups.')
    print('PASS Backup folder and space')
    identity = connected()
    device = hid.device()
    try:
        device.open_path(identity[0])
    finally:
        device.close()
    check(connected() == identity, 'Keyboard changed during check.')
    print('PASS USB layout and control interface access')
    return identity

def verified_backup(identity):
    print('Do not unplug the keyboard during the restarts.')
    folder=ROOT/datetime.now().strftime('%Y%m%d-%H%M%S-%f')
    folder.mkdir(parents=True)
    print('Keep this folder:',folder)
    first=folder/'before.bin'
    print('[Restart 1] Backup read. Keyboard will restart.',flush=True)
    isp('read',first,identity)
    before=first.read_bytes()
    mode=identify(before)
    second=folder/'verified.bin'
    print('[Restart 2] Confirm backup. Keyboard will restart.',flush=True)
    isp('read',second,identity)
    check(before==second.read_bytes()==first.read_bytes(),'Reads differ. No flash.')
    print('Verified full backup SHA-256',sha256(before).hexdigest())
    return folder,before,mode

def check_firmware():
    identity = preflight()
    print('Confirm the physical label says Hi75C Pro. Close lighting apps.')
    print('Two firmware reads, two keyboard restarts. No firmware writes.')
    print('Keep USB connected and the PC awake. Stop if unsure.')
    if input('Type READ to continue or press Enter to cancel: ').strip() != 'READ':
        raise RuntimeError('Check canceled. Firmware compatibility unknown.')
    folder, _, mode = verified_backup(identity)
    print('PASS Both 65536-byte reads and saved backups match.')
    print('PASS Recognized bootloader and fixed data regions.')
    print('Keep the entire backup folder:', folder)
    if mode == PATCHED:
        print('Already running this patch. Open Hi75C.exe. Skip installation.')
    elif mode == FIRST:
        print('Running the first version of this patch, where the knob can flash.')
        print('Compatible for update. Open Setup.cmd and choose install.')
        print('Updating is optional. Firmware updates still carry risk.')
    elif mode == STOCK:
        print('Compatible for installation. Recognized stock firmware.')
        print('Open Setup.cmd and choose install. Firmware updates still carry risk.')
    else:
        raise RuntimeError('Unsupported firmware.')

def dispatch(args):
    if args == ['--check']:
        check_firmware()
    elif not args:
        main()
    else:
        raise RuntimeError('Unknown option. No operation performed.')

def main():
    tools_ready()
    print('One wired Hi75C Pro only. Close lighting apps.')
    print('EXPECTED: Your keyboard will briefly turn off and reconnect 4 times during a full install or revert.')
    print('Lights and typing may stop each time. Keep USB connected and the PC awake.')
    print('Restarts 1 and 2: backup checks. Restarts 3 and 4: write and verify after FLASH.')
    print('Backup only, canceling at FLASH, or installing an existing patch ends after 2 restarts.')
    choice=input('Enter backup, install, or revert (anything else cancels): ').strip()
    if choice not in ('backup','install','revert'):
        return
    identity=connected()
    folder,before,mode=verified_backup(identity)
    first=folder/'before.bin'
    second=folder/'verified.bin'
    if choice=='backup':
        print({STOCK:'Recognized stock firmware.', FIRST:'Running the first version of this patch.'}.get(mode,'Already running this patch.'))
        return
    if choice=='install':
        if mode==PATCHED:
            print('Already running this patch. Open Hi75C.exe. No rewrite needed.')
            return
        if mode==FIRST:
            print('Updating the first version of this patch. No original backup file is needed.')
        image=candidate(stock_from(before[:61440]))
        changes=CHANGES['update' if mode==FIRST else 'new']
        check(identify(image+before[61440:])==PATCHED,'Unexpected patch output')
    else:
        check(mode in (FIRST,PATCHED),'Expected the patched firmware')
        selected=input('Drag your original before.bin into this window and press Enter: ').strip().strip('"')
        if not selected:
            return
        source=Path(selected).read_bytes()
        check(identify(source)==STOCK,'That backup already has the patch. Use before.bin from your first install')
        check(source[61440:]==before[61440:],'Original backup mismatch')
        # Revert code only. Preserve current settings and device-specific data.
        image=source[:0xb000]+before[0xb000:61440]
        changes=CHANGES['undo first' if mode==FIRST else 'new']
    check(len(image)==61440 and image[0xb000:]==before[0xb000:61440],'Image bounds')
    check(sum(a!=b for a,b in zip(image,before))==changes,'Unexpected patch size')
    print('Power loss or incompatible hardware can permanently disable USB recovery.')
    print('Do not unplug, change devices or sleep until verification finishes.')
    print('Do not change keyboard lighting, press Ctrl+C or close this window either.')
    print('2 restarts complete. Confirming will cause 2 more. Wait for Verified before unplugging.')
    if input('Type FLASH to '+choice+' or Enter to cancel: ')!='FLASH':
        return
    check(first.read_bytes()==second.read_bytes()==before,'Backup changed. No write.')
    with tempfile.TemporaryDirectory() as tmp:
        path=Path(tmp)/'firmware.bin'
        path.write_bytes(image)
        check(path.read_bytes()==image,'Staging error')
        print('[Restart 3 of 4] Writing once. Do not unplug. Keyboard will restart.',flush=True)
        isp('write',path,identity)
    after=folder/'after.bin'
    print('[Restart 4 of 4] Final read. One last restart.',flush=True)
    isp('read',after,identity)
    check(after.read_bytes()==image+before[61440:],'Post-flash mismatch. Stop and keep all backups.')
    print('Verified. Test typing and the knob before continuing.')

if __name__=='__main__':
    import msvcrt
    ROOT.mkdir(exist_ok=True)
    with (ROOT/'setup.lock').open('a+b') as lock:
        lock.seek(0)
        try:
            msvcrt.locking(lock.fileno(),msvcrt.LK_NBLCK,1)
        except OSError:
            sys.exit('Another setup may be running. Do not start a second copy.')
        try:
            dispatch(sys.argv[1:])
        except (RuntimeError, ValueError, EOFError, OSError, subprocess.CalledProcessError, ImportError) as exc:
            sys.exit('Stopped. Keep backups and do not retry automatically. '+str(exc))
