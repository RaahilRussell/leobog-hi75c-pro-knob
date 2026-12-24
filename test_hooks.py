"""Runs the patch's own code in a tiny 8051 emulator. No firmware image or keyboard needed."""
from hashlib import sha256
import unittest
import patch as p
import setup_knob as setup

BUFFER, OUTPUTS = 0x14a, ((0x694, 195), (0x696, 196), (0x698, 197), (0x6b8, 195))


class Cpu:
    """Only the instructions the hooks use. Anything else raises."""
    def __init__(self):
        self.x, self.code = bytearray(4096), bytearray(65536)
        for at, hook in ((p.HOOK1, p.received()), (p.HOOK2, p.indicator())):
            self.code[at:at + len(hook)] = hook

    def run(self, pc):
        """Follow the code to its return (None) or its jump back into stock code."""
        a = b = r7 = carry = d = 0
        while p.HOOK1 <= pc < p.END:
            o, n, m = self.code[pc:pc + 3]
            size = 1
            if o == 0x90: d, size = n << 8 | m, 3
            elif o == 0xe0: a = self.x[d]
            elif o == 0xf0: self.x[d] = a
            elif o == 0xa3: d += 1
            elif o == 0xe4: a = 0
            elif o == 0x74: a, size = n, 2
            elif o == 0xb4: carry, size = a < n, 3 + (m if a != n else 0)
            elif o == 0x75 and n == 0xf0: b, size = m, 3
            elif o == 0xa4: a, b, carry = a * b & 255, a * b >> 8, 0
            elif o == 0x24: a, carry, size = a + n & 255, a + n > 255, 2
            elif o == 0x34: a, carry, size = a + n + carry & 255, a + n + carry > 255, 2
            elif o == 0xff: r7 = a
            elif o == 0xef: a = r7
            elif o == 0xe5 and n == 0xf0: a, size = b, 2
            elif o == 0x22: return None
            elif o == 2:
                pc, self.d = n << 8 | m, d
                continue
            else: raise AssertionError(hex(o))
            pc += size
        return pc


def report(levels=None, tag=b'', color=0):
    out = bytearray([6, 8, 0, 0, 1, 0, 122, 1]) + bytes([color]) * 366 + bytes(12)
    for slot in (29, 41, 47):
        out[8 + slot * 3:11 + slot * 3] = bytes(3)
    if levels:
        out[131], out[95], out[132], out[133] = levels
    out[149:149 + len(tag)] = tag
    return out


class Hooks(unittest.TestCase):
    def setUp(self):
        self.cpu = Cpu()

    def fill(self, data, count=386):
        self.cpu.x[BUFFER + 8:BUFFER + count] = data[8:count]

    def send(self, data):
        self.fill(data)
        return self.cpu.run(p.HOOK1)

    def knob(self):
        """The four outputs in Blue Purple Green Red order, or None for the stock effect."""
        end = self.cpu.run(p.HOOK2)
        if end == 0x440b:
            self.assertEqual(self.cpu.d, 0x0329)  # The instruction the jump replaced
            return None
        self.assertEqual(end, 0x44f7)
        blue, green, red, purple = [((self.cpu.x[at] << 8 | self.cpu.x[at + 1]) - offset) / 4 for at, offset in OUTPUTS]
        return blue, purple, green, red

    def test_stock_until_asked(self):
        self.assertIsNone(self.knob())
        self.assertEqual(self.send(report(color=9)), 0x056e)
        self.assertIsNone(self.knob())

    def test_every_level(self):
        for n in range(256):
            levels = (n, 255 - n, n ^ 90, n * 7 & 255)
            self.assertIsNone(self.send(report(levels, b'KNB')))  # Leaves the keys alone
            self.assertEqual(self.knob(), levels)

    def test_never_flashes_while_keys_change(self):
        self.send(report((90, 60, 5, 7), b'KNB'))
        for color in range(0, 256, 15):
            data = report(color=color)
            for count in range(16, 387, 8):  # Holds even with a half-written report
                self.fill(data, min(count, 386))
                self.assertEqual(self.knob(), (90, 60, 5, 7))
            self.assertEqual(self.send(data), 0x056e)  # Keys still refresh
            self.assertEqual(self.knob(), (90, 60, 5, 7))

    def test_release(self):
        self.send(report((1, 2, 3, 4), b'KNB'))
        self.assertIsNone(self.send(report(tag=b'KNR')))
        self.assertIsNone(self.knob())
        self.send(report((1, 2, 3, 4), b'KNB'))
        self.assertEqual(self.knob(), (1, 2, 3, 4))

    def test_other_tags_are_colors(self):
        for tag in (b'KNX', b'KAB', b'XNB', b'KN'):
            self.assertEqual(self.send(report((1, 2, 3, 4), tag)), 0x056e)
            self.assertIsNone(self.knob())

    def test_half_a_tag_is_not_a_release(self):
        self.send(report((1, 2, 3, 4), b'KNB'))
        for tag in (b'KRR', b'XNR', b'KNX', b'RRR'):
            self.assertEqual(self.send(report(tag=tag)), 0x056e)
            self.assertEqual(self.knob(), (1, 2, 3, 4))

    def test_fingerprints(self):
        """Changing either hook or a known image needs a fresh hardware test."""
        self.assertEqual(sha256(p.received() + p.indicator()).hexdigest(), '490f281a49ae91e922fc011f3ee26c69ff9aec67a5d1a1d464d0921f450a38ea')
        self.assertEqual([h[:8] for h in (p.STOCK, p.FIRST, p.PATCHED, setup.BOOT, setup.DATA)],
                         ['8736b796', '69251616', 'ed1addb5', '0f8dc851', '341fee0d'])

    def test_only_expected_memory(self):
        before = bytes(self.cpu.x)
        self.send(report((1, 2, 3, 4), b'KNB'))
        self.knob()
        allowed = {*range(BUFFER, BUFFER + 386), *range(0xff0, 0xff5), *(a + i for a, _ in OUTPUTS for i in (0, 1))}
        self.assertTrue({i for i, v in enumerate(self.cpu.x) if v != before[i]} <= allowed)


if __name__ == '__main__':
    unittest.main()
