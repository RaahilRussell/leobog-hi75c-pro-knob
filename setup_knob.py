"""Local Windows setup. Never bundle a firmware image."""
from datetime import datetime
from hashlib import md5, sha256
from pathlib import Path
import shutil
import subprocess
import tempfile
import time
import sys
from knob import target
from patch import STOCK, PATCHED, candidate

EXE = Path(__file__).resolve().with_name('sinowisp.exe')
if not EXE.is_file() and shutil.which('sinowisp.exe'):
    EXE = Path(shutil.which('sinowisp.exe')).resolve()
BOOT = '3e0ebd0c440af5236d7ff8872343f85d'
ROOT = Path.home() / 'Hi75C-backups'

def check(ok, reason):
    if not ok:
        raise RuntimeError(reason)

def identify(full):
    check(len(full)==65536 and md5(full[61440:]).hexdigest()==BOOT,
          'Unknown bootloader or incomplete read')
    digest=sha256(full[:0xb000]).hexdigest()
    check(digest in (STOCK,PATCHED), 'Unsupported firmware. No guessed offsets.')
    return digest

def isp(action,path):
    import hid
    target()
    boards=hid.enumerate(0x258a,0x010c)
    check(sum(b'col05' in d['path'].lower() for d in boards)==1,'Disconnect other keyboards')
    options=['-s','full'] if action=='read' else []
    subprocess.run([str(EXE),action,'-d','leobog-hi75c-pro','--format','bin',*options,str(path)],check=True)
    time.sleep(3)

def main():
    check(sys.platform=='win32' and EXE.is_file(),'Place sinowisp.exe beside setup_knob.py on Windows.')
    help_text=subprocess.check_output([str(EXE),'read','--help'],text=True)
    check('leobog-hi75c-pro' in help_text, 'This sinowisp build lacks the required Hi75C Pro profile.')
    print('One wired Hi75C Pro only. Close lighting apps. Reads briefly restart the keyboard.')
    choice=input('Enter backup, install, or revert (anything else cancels): ').strip()
    if choice not in ('backup','install','revert'):
        return
    folder=ROOT/datetime.now().strftime('%Y%m%d-%H%M%S-%f')
    folder.mkdir(parents=True)
    print('Keep this folder:',folder)
    first=folder/'before.bin'
    isp('read',first)
    before=first.read_bytes()
    mode=identify(before)
    second=folder/'verified.bin'
    isp('read',second)
    check(before==second.read_bytes(),'Reads differ. No flash.')
    print('Verified full backup SHA-256',sha256(before).hexdigest())
    if choice=='backup':
        return
    if choice=='install':
        if mode==PATCHED:
            print('Already running this patch. Open Knob.html. No rewrite needed.')
            return
        image=candidate(before[:61440])
        check(identify(image+before[61440:])==PATCHED,'Unexpected patch output')
    else:
        check(mode==PATCHED,'Expected the patched firmware')
        try:
            import tkinter as tk
            from tkinter import filedialog
            root=tk.Tk()
            root.withdraw()
            selected=filedialog.askopenfilename(title='Choose your original stock before.bin', initialdir=str(ROOT), filetypes=[('Backup','*.bin')])
            root.destroy()
        except ImportError:
            selected=input('Path to original before.bin: ').strip().strip('"')
        except tk.TclError:
            selected=input('Path to original before.bin: ').strip().strip('"')
        if not selected:
            return
        source=Path(selected).read_bytes()
        check(identify(source)==STOCK and source[61440:]==before[61440:],'Original backup mismatch')
        # Revert code only. Preserve current settings and device-specific data.
        image=source[:0xb000]+before[0xb000:61440]
    check(len(image)==61440 and image[0xb000:]==before[0xb000:61440],'Image bounds')
    check(sum(a!=b for a,b in zip(image,before))==140,'Unexpected patch size')
    print('Power loss or incompatible hardware can permanently disable USB recovery.')
    print('Do not unplug, change devices or sleep until verification finishes.')
    if input('Type FLASH to '+choice+' or Enter to cancel: ')!='FLASH':
        return
    with tempfile.TemporaryDirectory() as tmp:
        path=Path(tmp)/'firmware.bin'
        path.write_bytes(image)
        check(path.read_bytes()==image,'Staging error')
        isp('write',path)
    after=folder/'after.bin'
    isp('read',after)
    check(after.read_bytes()==image+before[61440:],'Post-flash mismatch. Stop and keep all backups.')
    print('Verified. Test typing and the knob before continuing.')

if __name__=='__main__':
    main()
