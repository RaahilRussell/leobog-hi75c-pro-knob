"""Minimal controller for an already patched Hi75C Pro. Requires hidapi."""
import argparse

def packet(levels, restore=False):
    blue, purple, green, red = levels
    report = bytearray(520)
    report[:8] = bytes.fromhex('06 08 00 00 01 00 7a 01')
    report[131:134] = bytes([blue, green, red])
    report[95] = purple
    report[149:152] = b'KNR' if restore else b'KNB'
    return bytes(report)

def target():
    import hid
    matches = [d['path'] for d in hid.enumerate(0x258a, 0x010c)
               if d['interface_number'] == 1 and d['usage_page'] == 0xff00
               and d['usage'] == 1 and b'col06' in d['path'].lower()]
    if len(matches) != 1:
        raise RuntimeError('Connect exactly one supported keyboard by USB.')
    return matches[0]

if __name__ == '__main__':
    import hid
    parser = argparse.ArgumentParser(description='Windows, patched Hi75C Pro only')
    parser.add_argument('levels', nargs='*', type=int, help='Blue Purple Green Red (0 to 255 each)')
    parser.add_argument('--restore', action='store_true', help='Release lighting override')
    args = parser.parse_args()
    if args.restore and args.levels:
        parser.error('Use --restore alone')
    levels = [0]*4 if args.restore else args.levels
    if len(levels) != 4 or any(x<0 or x>255 for x in levels):
        parser.error('Supply four values from 0 to 255')
    dev = hid.device()
    dev.open_path(target())
    try:
        if dev.send_feature_report(packet(levels,args.restore)) != 520:
            raise IOError('Incomplete report')
    finally:
        dev.close()
