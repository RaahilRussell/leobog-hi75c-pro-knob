"""Build the two hooks locally from a matching owner's dump."""
from hashlib import sha256
STOCK='8736b796d8f951b6c7948c3b34e9dd62cacecf4f5edd82081993f0dcbfdca148'
# The first patch, kept so setup can recognize and update it.
FIRST='692516166b00f3d95faaa61562150a1022fb4c9f8a38b856951ee5f420968326'
PATCHED='ed1addb5f0228a231332073622b8e48e3fa9395e8385d644946c73501e699869'

# Where a received live report lands. Slots 29, 41 and 47 hold the levels and tag.
# The stock key renderer skips all three. The next report overwrites this memory a
# few bytes at a time, so reading levels straight from it made the knob flash.
BLUE,GREEN,RED,PURPLE,TAG=0x1cd,0x1ce,0x1cf,0x1a9,0x1df
# Startup clears all 4 KB. The stock code uses nothing above 0xf69.
KEEP=0xff0
HELD=KEEP+4
HOOK1,HOOK2,END=0xad00,0xad50,0xadc0

def assemble(origin,program):
    """Join byte strings. 'name' marks a place, ('name',) is a branch to it."""
    out,places,branches=bytearray(),{},[]
    for part in program:
        if isinstance(part,str):
            places[part]=len(out)
        elif isinstance(part,tuple):
            branches.append((len(out),part[0]))
            out.append(0)
        else:
            out+=part
    for at,name in branches:
        out[at]=places[name]-at-1
        if out[at]>127: raise ValueError('branch range')
    if origin+len(out)>END: raise ValueError('no room')
    return bytes(out)

def op(text): return bytes.fromhex(text)
def dptr(addr): return bytes([0x90,addr>>8,addr&255])
def jump(addr): return bytes([2,addr>>8,addr&255])
LOAD,STORE,NEXT,RET,CLEAR=op('e0'),op('f0'),op('a3'),op('22'),op('e4')
def unless(value,name): return [bytes([0xb4,value]),(name,)]
def move(src,dst): return [dptr(src),LOAD,dptr(dst),STORE]

def received():
    """Runs when a live report is complete. Only the accumulator and data pointer change."""
    return assemble(HOOK1,[
        dptr(TAG),LOAD,*unless(75,'keys'),NEXT,LOAD,*unless(78,'keys'),NEXT,LOAD,*unless(66,'release?'),
        # KNB. Keep the levels where no later report can touch them.
        *move(BLUE,KEEP),*move(GREEN,KEEP+1),*move(RED,KEEP+2),*move(PURPLE,KEEP+3),
        dptr(HELD),op('74 4b'),STORE,RET,
        # KNR. Give the knob back.
        'release?',*unless(82,'keys'),CLEAR,dptr(HELD),STORE,RET,
        # Anything else is key colors, for the stock refresh.
        'keys',jump(0x056e)])

def indicator():
    """Runs in place of the knob's own effect, after the stock startup guard."""
    code=[dptr(HELD),LOAD,*unless(75,'stock')]
    for i,(dst,offset) in enumerate([(0x694,195),(0x696,196),(0x698,197),(0x6b8,195)]):
        # Level times 4 plus the channel offset, stored big endian
        code+=[dptr(KEEP+i),LOAD,op('75 f0 04 a4 24'),bytes([offset]),op('ff e5 f0 34 00'),
               dptr(dst),STORE,NEXT,op('ef'),STORE]
    return assemble(HOOK2,[*code,jump(0x44f7),'stock',op('90 03 29'),jump(0x440b)])

def candidate(b):
    """Stock application in, patched application out."""
    if len(b)!=61440 or sha256(b[:0xb000]).hexdigest()!=STOCK: raise ValueError('Unexpected input')
    out=bytearray(b)
    def put(addr,old,new):
        if len(old)!=len(new) or b[addr:addr+len(old)]!=old: raise ValueError(hex(addr))
        out[addr:addr+len(new)]=new
    if any(b[HOOK1:END]): raise ValueError('Hook space is in use')
    first,second=received(),indicator()
    if HOOK1+len(first)>HOOK2: raise ValueError('Hooks overlap')
    put(HOOK1,bytes(len(first)),first)
    put(HOOK2,bytes(len(second)),second)
    put(0x04a4,op('02 05 6e'),jump(HOOK1))
    put(0x4408,op('90 03 29'),jump(HOOK2))
    return bytes(out)

def stock_from(b):
    """Undo either patch. The result has to match the stock fingerprint exactly."""
    if len(b)!=61440 or sha256(b[:0xb000]).hexdigest() not in (STOCK,FIRST,PATCHED): raise ValueError('Unexpected input')
    out=bytearray(b)
    out[HOOK1:END]=bytes(END-HOOK1)
    out[0x04a4:0x04a7]=op('02 05 6e')
    out[0x4408:0x440b]=op('90 03 29')
    if sha256(out[:0xb000]).hexdigest()!=STOCK: raise ValueError('Could not rebuild the stock code')
    return bytes(out)
