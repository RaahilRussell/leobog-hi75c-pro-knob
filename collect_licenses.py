"""Collect license files for everything bundled in the Windows ZIP."""
from importlib.metadata import distribution
from pathlib import Path
import json
import re
import shutil
import subprocess
import sys

NAME = re.compile(r'^(licen[sc]e|copying|notice|copyright)', re.I)


def collect(out, flasher):
    out.mkdir(parents=True, exist_ok=True)
    python = [p for p in (Path(sys.base_prefix) / 'LICENSE.txt', Path(sys.base_prefix) / 'LICENSE') if p.is_file()]
    if not python:
        raise SystemExit('Python license not found')
    shutil.copyfile(python[0], out / 'Python.txt')
    for package in ('hidapi', 'pyinstaller'):
        dist = distribution(package)
        found = [f for f in dist.files or [] if NAME.match(f.name)]
        if not found:
            raise SystemExit('No license file for ' + package)
        for f in found:
            shutil.copyfile(dist.locate_file(f), out / f'{package}-{f.name}')
    meta = json.loads(subprocess.check_output(
        ['cargo', 'metadata', '--format-version', '1', '--locked',
         '--filter-platform', 'x86_64-pc-windows-msvc'], cwd=flasher))
    summary = []
    for crate in sorted(meta['packages'], key=lambda c: c['name']):
        summary.append(f"{crate['name']} {crate['version']} · {crate['license'] or 'see file'} · {crate['repository'] or ''}")
        for f in Path(crate['manifest_path']).parent.iterdir():
            if f.is_file() and NAME.match(f.name):
                shutil.copyfile(f, out / f"rust-{crate['name']}-{f.name}")
    # Python for Windows bundles OpenSSL 3, which uses the unmodified Apache 2.0 text.
    apache = (out / 'rust-cfg-if-LICENSE-APACHE').read_text(encoding='utf-8')
    if 'Version 2.0, January 2004' not in apache:
        raise SystemExit('Apache 2.0 text not found')
    (out / 'OpenSSL.txt').write_text('OpenSSL (libcrypto), https://www.openssl.org\nLicensed under the Apache License 2.0:\n\n' + apache, encoding='utf-8')
    (out / 'rust-crates.txt').write_text('\n'.join(summary) + '\n', encoding='utf-8')
    print(len(list(out.iterdir())), 'license files collected')


if __name__ == '__main__':
    collect(Path(sys.argv[1]), Path(sys.argv[2]))
