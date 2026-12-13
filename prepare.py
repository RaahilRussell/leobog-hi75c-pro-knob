"""Prepare local tools only. All USB operations stay in setup_knob.py."""
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import urllib.request
import webbrowser
import zipfile

BASE = Path(__file__).resolve().parent
REV = '80c82fb73feefac372708b5fabd4631201a160db'
URL = 'https://github.com/karstx/sinowisp/archive/' + REV + '.zip'


def prepare():
    exe = BASE / 'sinowisp.exe'
    build = not exe.is_file() and not shutil.which('sinowisp.exe')
    cargo = shutil.which('cargo')
    if build and not cargo:
        print('Install Rust with the Windows build tools or provide sinowisp.exe.')
        print('Reopen Start.cmd after installation.')
        webbrowser.open('https://rustup.rs/')
        return 1

    env = BASE / '.setup-env'
    python = env / 'Scripts' / 'python.exe'
    if not python.exists():
        subprocess.run([sys.executable, '-m', 'venv', str(env)], check=True)
    if subprocess.run([str(python), '-c', 'import hid; assert callable(hid.enumerate)'],
                      stderr=subprocess.DEVNULL).returncode:
        subprocess.run([str(python), '-m', 'pip', 'install', 'hidapi'], check=True)
    if build:
        print('Building sinowisp. This may take several minutes.', flush=True)
        with tempfile.TemporaryDirectory() as tmp:
            archive = Path(tmp) / 'source.zip'
            urllib.request.urlretrieve(URL, archive)
            with zipfile.ZipFile(archive) as source:
                source.extractall(tmp)
            root = Path(tmp) / ('sinowisp-' + REV)
            subprocess.run([cargo, 'build', '--release', '--locked'], cwd=root, check=True)
            staging = BASE / 'sinowisp.exe.part'
            shutil.copyfile(root / 'target/release/sinowisp.exe', staging)
            staging.replace(exe)
    return subprocess.run([str(python), str(BASE / 'setup_knob.py')], cwd=BASE).returncode


if __name__ == '__main__':
    if sys.platform != 'win32':
        sys.exit('Windows only.')
    print('Setup may install hidapi locally and download and compile sinowisp from GitHub.')
    if input('Press Enter to continue or type anything to cancel: '):
        sys.exit()
    try:
        sys.exit(prepare())
    except (OSError, subprocess.CalledProcessError, zipfile.BadZipFile) as error:
        sys.exit('Could not prepare setup tools: ' + str(error))
