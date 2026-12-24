"""Offline regression checks. No HID access or external program calls."""
import io
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
import unittest
import setup_knob as m

class Safety(unittest.TestCase):
    def test_invalid(self):
        for size in (0,61440,65536,65537):
            with self.assertRaises(RuntimeError):
                m.identify(bytes(size))

    def test_device_changed(self):
        with patch.object(m,'connected',return_value='other'), patch.object(m.subprocess,'run') as call:
            with self.assertRaises(RuntimeError):
                m.isp('write',Path('unused'),'original')
            call.assert_not_called()

    def test_isp_failure_never_retries(self):
        with patch.object(m,'connected',return_value='same'), patch.object(m.subprocess,'run',side_effect=OSError) as call:
            with self.assertRaises(OSError):
                m.isp('write',Path('unused'),'same')
            self.assertEqual(call.call_count,1)
            self.assertIn('--retry',call.call_args.args[0])
            self.assertNotIn('--force',call.call_args.args[0])

    def test_exact_flasher_commands(self):
        common = [str(m.EXE), None, '--retry', '1', '-d', 'leobog-hi75c-pro', '--format', 'bin']
        for op, extra in (('read', ['-s', 'full']), ('write', [])):  # A write never asks for the whole chip
            with patch.object(m,'connected',return_value='same'), patch.object(m.time,'sleep'), patch.object(m.subprocess,'run') as call:
                m.isp(op,Path('image'),'same')
                expected = common[:1] + [op] + common[2:] + extra + ['image']
                call.assert_called_once_with(expected,check=True)
        with patch.object(m,'connected',side_effect=['same','other']), patch.object(m.time,'sleep'), patch.object(m.subprocess,'run'):
            with self.assertRaises(RuntimeError):
                m.isp('read',Path('image'),'same')

    def test_flow(self):
        for case in ('mismatch','cancel','already','wrong_size','failed_write','bad_readback','install'):
            with self.subTest(case=case), TemporaryDirectory() as tmp:
                calls=[]
                def fake(op,path,identity):
                    calls.append(op)
                    if op=='write':
                        if case=='failed_write':
                            raise OSError()
                        return
                    data=bytes(65536)
                    if case=='mismatch' and len(calls)==2:
                        data=b'bad'
                    if len(calls)==4 and case!='bad_readback':
                        data=bytes([1])*m.CHANGES['new']+data[m.CHANGES['new']:]
                    path.write_bytes(data)
                def identify(data):
                    return m.PATCHED if case=='already' or data[0] else m.STOCK
                def candidate(data):
                    return b'' if case=='wrong_size' else bytes([1])*m.CHANGES['new']+data[m.CHANGES['new']:]
                with patch.multiple(m,stock_from=lambda data:data, ROOT=Path(tmp),EXE=Path(__file__),isp=fake,identify=identify,
                                    connected=lambda:'same',candidate=candidate), patch.object(m.sys,'platform','win32'), patch.object(
                        m.subprocess,'check_output',return_value='leobog-hi75c-pro'), patch('sys.stdout',io.StringIO()), patch(
                        'builtins.input',side_effect=['install','cancel' if case=='cancel' else 'FLASH']):
                    if case in ('mismatch','wrong_size','failed_write','bad_readback'):
                        with self.assertRaises((RuntimeError,OSError)):
                            m.main()
                    else:
                        m.main()
                expected=['read','read']
                if case in ('failed_write','bad_readback','install'):
                    expected.append('write')
                if case in ('bad_readback','install'):
                    expected.append('read')
                self.assertEqual(calls,expected)

if __name__=='__main__':
    unittest.main()
