import struct
from pathlib import Path
p=lambda fmt,*v:struct.pack('<'+fmt,*v)
# Linux AArch64 executable, write(1, message, len), then exit(0).
msg=b'DOOM_DO_ARM64_ELF_OK\n'
ins=[0xd2800020,0x100000e1,0xd2800002|(len(msg)<<5),0xd2800808,0xd4000001,0xd2800000,0xd2800ba8,0xd4000001]
code=p('8I',*ins)+msg
n=120+len(code);base=0x400000
elf=b'\x7fELF\x02\x01\x01'+bytes(9)+p('HHIQQQIHHHHHH',2,183,1,base+120,64,0,0,64,56,1,0,0,0)
elf+=p('IIQQQQQQ',1,5,0,base,base,n,n,0x1000)+code
Path('probe/hello.mjs').write_text('export default new Uint8Array(['+','.join(str(x) for x in elf)+']);\n')
Path('probe/jspi.wasm').write_bytes(bytes.fromhex('0061736d010000000105016000017f020c0103656e760464656c790000030201000707010372756e00010a09010700100041016a0b'))
