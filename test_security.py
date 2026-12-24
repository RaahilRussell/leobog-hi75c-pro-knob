"""Synthetic data only. No USB calls, downloads or external processes."""
import io
import sys
import unittest
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from unittest.mock import Mock, patch

import knob
import patch as firmware
import setup_knob as app
import prepare


def stock():
    buf = bytearray(65536)
    buf[0x4a4:0x4a7] = bytes.fromhex('02 05 6e')
    buf[0x4408:0x440b] = bytes.fromhex('90 03 29')
    return bytes(buf)


# The first patch, as installed on keyboards before the levels were kept.
FIRST_HOOKS = bytes.fromhex(
    '9001dfe0b44b0fa3e0b44e0aa3e0b4420122b452012202056e000000000000009001dfe0b44b65a3e0b44e60'
    'a3e0b4425b9001cde075f004a424c3ffe5f03400900694f0a3eff09001cee075f004a424c4ffe5f034009006'
    '96f0a3eff09001cfe075f004a424c5ffe5f03400900698f0a3eff09001a9e075f004a424c3ffe5f034009006'
    'b8f0a3eff00244f790032902440b')


def first(stock_image):
    buf = bytearray(stock_image)
    buf[0xad00:0xad00+len(FIRST_HOOKS)] = FIRST_HOOKS
    buf[0x4a4:0x4a7] = bytes.fromhex('02 ad 00')
    buf[0x4408:0x440b] = bytes.fromhex('02 ad 20')
    return bytes(buf)


def digest(data):
    return sha256(data).hexdigest()


class Firmware(unittest.TestCase):
    def setUp(self):
        self.original = stock()
        code = digest(self.original[:0xb000])
        self.first = first(self.original)
        old = digest(self.first[:0xb000])
        self.enterContext(patch.multiple(firmware, STOCK=code, FIRST=old))
        self.image = firmware.candidate(self.original[:61440])
        new = digest(self.image[:0xb000])
        self.enterContext(patch.object(firmware, 'PATCHED', new))
        self.enterContext(patch.multiple(app, STOCK=code, FIRST=old, PATCHED=new,
                                         BOOT=digest(bytes(4096)), DATA=digest(bytes(0x3c00))))

    def test_hooks_and_bounds(self):
        self.assertEqual(app.identify(self.original), app.STOCK)
        self.assertEqual(app.identify(self.image + bytes(4096)), app.PATCHED)
        self.assertEqual(self.image[0x4a4:0x4a7], bytes.fromhex('02 ad 00'))
        self.assertEqual(self.image[0x4408:0x440b], bytes.fromhex('02 ad 50'))
        self.assertEqual(len(self.image), 61440)
        changed = [i for i,b in enumerate(self.image) if self.original[i] != b]
        self.assertEqual(len(changed), app.CHANGES['new'])
        self.assertTrue(all(0xad00 <= i < 0xadc0 or 0x4a4 <= i < 0x4a7
                            or 0x4408 <= i < 0x440b for i in changed))

    def test_reject_wrong_input(self):
        for data in (self.original, self.image, bytes(61440), self.original[:61439]):
            with self.assertRaises(ValueError):
                firmware.candidate(data)

    def test_never_overwrite_occupied_slots(self):
        for i in (0xad00, 0xad4f, 0xad50, 0xadbf, 0x4408, 0x4a4):
            data = bytearray(self.original[:61440])
            data[i] ^= 1
            with patch.object(firmware, 'STOCK', digest(data[:0xb000])), self.assertRaises(ValueError):
                firmware.candidate(data)

    def test_region_boundaries(self):
        for i in (0,0xafff,0xb000,0xc5ff,0xca00,0xefff,0xf000,65535):
            data = bytearray(self.original)
            data[i] ^= 1
            with self.subTest(i=i), self.assertRaises(RuntimeError):
                app.identify(data)

    def test_preserve_settings(self):
        data = bytearray(self.original)
        data[0xc600:0xca00] = b'x'*1024
        self.assertEqual(app.identify(data), app.STOCK)
        self.assertEqual(firmware.candidate(data[:61440])[0xb000:], data[0xb000:61440])

    def test_undo_either_patch(self):
        for data in (self.original, self.first, self.image):
            self.assertEqual(firmware.stock_from(data[:61440]), self.original[:61440])
        for i in (0, 0xad00, 0x4a4):
            data = bytearray(self.first[:61440])
            data[i] ^= 1
            with self.assertRaises(ValueError):
                firmware.stock_from(data)
        with self.assertRaises(ValueError):
            firmware.stock_from(self.first)

    def flow(self, choice, confirm='FLASH', tamper=False, start=None, backup=None, tampered='before.bin'):
        root = Path(self.enterContext(TemporaryDirectory()))
        source = root/'original.bin'
        source.write_bytes(self.original if backup is None else backup)
        current = bytearray(self.image + bytes(4096) if choice=='revert' else self.original)
        if start:
            current[:61440] = start[:61440]
        current[0xc600] = 42
        calls = []
        def fake(op, path, identity):
            calls.append(op)
            if op == 'read':
                path.write_bytes(current)
            else:
                current[:61440] = path.read_bytes()
        def answer(prompt):
            if prompt.startswith('Drag'):
                return str(source)
            if prompt.startswith('Type'):
                if tamper:
                    next(root.glob('*/'+tampered)).write_bytes(b'changed')
                return confirm
            return choice
        with patch.multiple(app, ROOT=root, tools_ready=Mock(), connected=Mock(), isp=fake),              patch('builtins.input', answer), patch('sys.stdout', io.StringIO()):
            if tamper:
                with self.assertRaisesRegex(RuntimeError,'Backup changed'):
                    app.main()
            else:
                app.main()
        self.assertEqual(current[0xc600],42)
        return calls, app.identify(current)

    def test_install(self):
        self.assertEqual(self.flow('install'), (['read','read','write','read'], app.PATCHED))

    def test_restore(self):
        self.assertEqual(self.flow('revert'), (['read','read','write','read'], app.STOCK))

    def test_update_first_version(self):
        self.assertEqual(self.flow('install', start=self.first), (['read','read','write','read'], app.PATCHED))
        self.assertEqual(self.flow('install', '', start=self.first), (['read','read'], app.FIRST))

    def test_already_current(self):
        self.assertEqual(self.flow('install', start=self.image), (['read','read'], app.PATCHED))

    def test_restore_first_version(self):
        self.assertEqual(self.flow('revert', start=self.first), (['read','read','write','read'], app.STOCK))

    def test_backup_only(self):
        self.assertEqual(self.flow('backup'), (['read','read'], app.STOCK))

    def test_changed_backup(self):
        for name in ('before.bin', 'verified.bin'):
            self.assertEqual(self.flow('install',tamper=True,tampered=name)[0], ['read','read'])

    def test_restore_needs_the_original_backup(self):
        other_boot = self.original[:-1] + b'x'
        for backup in (self.first, self.image + bytes(4096), other_boot, self.original[:61440], b''):
            for start in (self.first, self.image):
                with self.assertRaises(RuntimeError):
                    self.flow('revert', start=start, backup=backup)
        with self.assertRaises(RuntimeError):
            self.flow('revert', start=self.original)

    def test_confirmation_exact(self):
        for reply in ('','flash','FLASH '):
            self.assertEqual(self.flow('install',reply)[0], ['read','read'])


    def test_checker_read_only(self):
        for case in ('stock','first','patched','cancel','bad_boot','bad_data','unknown',
                     'short','mismatch','tamper','read_error'):
            with self.subTest(case=case), TemporaryDirectory() as tmp:
                calls = []
                out = io.StringIO()
                def fake(op,path,identity):
                    self.assertEqual(op,'read')
                    self.assertEqual(identity,'initial')
                    calls.append(path)
                    data = bytearray(self.image + bytes(4096) if case=='patched' else self.original)
                    if case=='first':
                        data = bytearray(self.first)
                    if case=='read_error':
                        raise OSError()
                    if case in ('bad_boot','bad_data','unknown'):
                        data[{'bad_boot':61440,'bad_data':0xb000,'unknown':1}[case]] ^= 1
                    if case=='short':
                        data.pop()
                    if len(calls)==2:
                        if case=='mismatch':
                            data[0xc600] ^= 1
                        if case=='tamper':
                            calls[0].write_bytes(b'changed')
                    path.write_bytes(data)
                with patch.multiple(app,ROOT=Path(tmp),preflight=lambda:'initial',isp=fake,
                                    main=Mock(side_effect=AssertionError),candidate=Mock(side_effect=AssertionError)), patch(
                        'builtins.input',return_value='' if case=='cancel' else 'READ'), patch('sys.stdout',out):
                    if case in ('stock','first','patched'):
                        app.dispatch(['--check'])
                        self.assertEqual([p.name for p in calls],['before.bin','verified.bin'])
                        self.assertEqual(calls[0].read_bytes(),calls[1].read_bytes())
                    else:
                        with self.assertRaises((RuntimeError,OSError)):
                            app.dispatch(['--check'])
                        self.assertEqual(len(calls),0 if case=='cancel' else 2 if case in ('tamper','mismatch') else 1)
                self.assertEqual('Compatible for installation' in out.getvalue(), case=='stock')
                self.assertEqual('Compatible for update' in out.getvalue(), case=='first')
                self.assertEqual('Already running this patch' in out.getvalue(), case=='patched')


class Compatibility(unittest.TestCase):
    def setUp(self):
        self.boards = [dict(path=b'usb#col%02d'%i, interface_number=1,
                            usage_page=0xff00,usage=1) for i in range(1,9)]
        self.hid = Mock()
        self.hid.enumerate.side_effect = lambda v,p: self.boards if (v,p)==(0x258a,0x010c) else []
        self.enterContext(patch.dict(sys.modules, hid=self.hid))
        root = Path(self.enterContext(TemporaryDirectory()))
        self.enterContext(patch.multiple(app, ROOT=root, EXE=Path(__file__), isp=Mock(), main=Mock()))
        self.enterContext(patch.object(sys,'platform','win32'))
        self.enterContext(patch.object(sys,'getwindowsversion',create=True,return_value=SimpleNamespace(major=10)))
        self.help = self.enterContext(patch.object(app.subprocess,'check_output',return_value='leobog-hi75c-pro'))
        self.enterContext(patch('sys.stdout',io.StringIO()))

    def tearDown(self):
        app.isp.assert_not_called()
        app.main.assert_not_called()
        self.hid.device.return_value.send_feature_report.assert_not_called()
        if self.help.called:
            self.help.assert_called_once_with([str(app.EXE),'read','--help'],text=True)

    def test_pass(self):
        app.preflight()
        dev = self.hid.device.return_value
        dev.open_path.assert_called_once_with(b'usb#col06')
        dev.close.assert_called_once()

    def test_unknown_switch(self):
        with self.assertRaises(RuntimeError):
            app.dispatch(['--check','install'])

    def test_wrong_os(self):
        with patch.object(sys,'platform','darwin'), self.assertRaises(RuntimeError):
            app.preflight()

    def test_missing_profile(self):
        self.help.return_value = 'other'
        with self.assertRaises(RuntimeError):
            app.preflight()

    def test_low_space(self):
        with patch.object(app.shutil,'disk_usage',return_value=SimpleNamespace(free=0)), self.assertRaises(RuntimeError):
            app.preflight()

    def test_access_denied(self):
        self.hid.device.return_value.open_path.side_effect = OSError()
        with self.assertRaises(OSError):
            app.preflight()
        self.hid.device.return_value.close.assert_called_once()

    def test_device_swap(self):
        with patch.object(app,'connected',side_effect=[(b'a',()),(b'b',())]), self.assertRaises(RuntimeError):
            app.preflight()

    def test_isp_present(self):
        self.hid.enumerate.side_effect = lambda v,p: self.boards
        with self.assertRaises(RuntimeError):
            app.connected()

    def test_missing_duplicate_or_extra(self):
        original = self.boards
        for self.boards in ([], original*2,original[:-1],original[:-1]+original[:1]):
            with self.assertRaises(RuntimeError):
                app.connected()

    def test_wrong_collection(self):
        for key,value in [('interface_number',0),('usage',2),('usage_page',1),('path',b'col07')]:
            with patch.dict(self.boards[5], {key:value}), self.assertRaises(RuntimeError):
                app.connected()


class Controllers(unittest.TestCase):
    def test_packets(self):
        for n in range(256):
            for release in (True,False):
                expected = bytearray(520)
                expected[:8] = bytes([6,8,0,0,1,0,122,1])
                expected[95] = 255-n
                expected[131:134] = bytes([n,73,154])
                expected[149:152] = b'KNR' if release else b'KNB'
                self.assertEqual(knob.packet([n,255-n,73,154], release),expected)

    def test_invalid_levels(self):
        for levels in ([],[0]*5,[0,0,-1,0],[256,0,0,0]):
            with self.assertRaises(ValueError):
                knob.packet(levels)

    def test_no_build_tools(self):
        with TemporaryDirectory() as tmp, patch.object(prepare,'BASE',Path(tmp)),              patch.object(prepare.shutil,'which',return_value=None), patch.object(prepare.webbrowser,'open'),              patch.object(prepare.subprocess,'run') as run, patch('sys.stdout',io.StringIO()):
            self.assertEqual(prepare.prepare(),1)
            run.assert_not_called()
