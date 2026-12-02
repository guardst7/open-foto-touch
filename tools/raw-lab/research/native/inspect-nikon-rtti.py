"""Find MSVC x64 RTTI virtual tables for selected class names, statically."""
import json,pathlib,re,struct,sys
import pefile
p=pefile.PE(sys.argv[1]);data=pathlib.Path(sys.argv[1]).read_bytes();base=p.OPTIONAL_HEADER.ImageBase
pattern=re.compile(sys.argv[2])
records=[]
code=[(s.VirtualAddress,s.VirtualAddress+max(s.Misc_VirtualSize,s.SizeOfRawData)) for s in p.sections if s.Characteristics&0x20000000]
for m in re.finditer(rb'\.\?AV[^\x00]{3,220}\x00',data):
    name=m.group()[:-1].decode('ascii',errors='replace')
    if not pattern.search(name):continue
    descriptor=p.get_rva_from_offset(m.start()-16);encoded=struct.pack('<I',descriptor);start=0
    while True:
        pos=data.find(encoded,start)
        if pos<0:break
        start=pos+4;candidate=pos-12
        if candidate<0:continue
        col=struct.unpack_from('<6I',data,candidate)
        try:col_rva=p.get_rva_from_offset(candidate)
        except pefile.PEFormatError:continue
        if col[0]!=1 or col[5]!=col_rva:continue
        needle=struct.pack('<Q',base+col_rva);ref=0
        while True:
            ref=data.find(needle,ref)
            if ref<0:break
            vtable=p.get_rva_from_offset(ref+8);methods=[]
            for i in range(128):
                value=struct.unpack_from('<Q',data,ref+8+i*8)[0]-base
                if not any(a<=value<b for a,b in code):break
                methods.append(hex(value))
            records.append({'name':name,'thisOffset':col[1],'vtable':hex(vtable),'methods':methods})
            ref+=8
print(json.dumps({'module':pathlib.Path(sys.argv[1]).name,'classes':records},indent=2))
