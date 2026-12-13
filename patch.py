"""Build the two hooks locally from a matching owner's dump."""
from hashlib import sha256
STOCK='8736b796d8f951b6c7948c3b34e9dd62cacecf4f5edd82081993f0dcbfdca148'
PATCHED='692516166b00f3d95faaa61562150a1022fb4c9f8a38b856951ee5f420968326'
def candidate(b):
    if len(b)!=61440 or sha256(b[:0xb000]).hexdigest()!=STOCK: raise ValueError('Unexpected input')
    out=bytearray(b)
    def put(addr,old,new):
        if len(old)!=len(new) or b[addr:addr+len(old)]!=old: raise ValueError(hex(addr))
        out[addr:addr+len(new)]=new
    # Command 08 dispatch. Special tag in slot 47 suppresses the usual
    # whole-keyboard refresh. KNB activates, KNR relinquishes control.
    # ACC and DPTR are scratch in both original paths.
    rx=bytes.fromhex('90 01 df e0 b4 4b 0f a3 e0 b4 4e 0a a3 e0 b4 42 01 22 b4 52 01 22 02 05 6e')
    # Branch mismatches must land on the final LJMP, offset 22.



    put(0xad00,bytes(len(rx)),rx)
    put(0x04a4,bytes.fromhex('02 05 6e'),bytes.fromhex('02 ad 00'))
    # Intercept after stock startup guard. Continue with indicator logic.
    code=bytearray.fromhex('90 01 df e0 b4 4b 00 a3 e0 b4 4e 00 a3 e0 b4 42 00')
    for src,dst,offset in [(0x1cd,0x694,195),(0x1ce,0x696,196),(0x1cf,0x698,197),(0x1a9,0x6b8,195)]:
        # MOVX input, MUL by 4, add channel offset, store big endian
        code.extend([0x90,src>>8,src&255,0xe0,0x75,0xf0,4,0xa4,0x24,offset,
                     0xff,0xe5,0xf0,0x34,0,0x90,dst>>8,dst&255,0xf0,0xa3,0xef,0xf0])
    code.extend(bytes.fromhex('02 44 f7'))
    for j in [6,11,16]:
        code[j]=len(code)-j-1
        if code[j]>127: raise ValueError('branch range')
    code.extend(bytes.fromhex('90 03 29 02 44 0b'))
    put(0xad20,bytes(len(code)),code)
    put(0x4408,bytes.fromhex('90 03 29'),bytes.fromhex('02 ad 20'))
    return bytes(out)

