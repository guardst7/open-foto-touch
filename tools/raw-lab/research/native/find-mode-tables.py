import json,pathlib,struct,sys
import pefile

for file in sys.argv[1:]:
    p=pefile.PE(file); data=pathlib.Path(file).read_bytes(); base=p.OPTIONAL_HEADER.ImageBase
    found=[]
    for name in ['STANDARD','NEUTRAL','VIVID','MONOCHROME','PORTRAIT','LANDSCAPE']:
        for encoding in ['ascii','utf-16le']:
            value=(name+'\0').encode(encoding); start=0
            while True:
                start=data.find(value,start)
                if start < 0: break
                rva=p.get_rva_from_offset(start); encoded=struct.pack('<Q',base+rva)
                references=[]; pos=0
                while True:
                    pos=data.find(encoded,pos)
                    if pos < 0: break
                    references.append(hex(p.get_rva_from_offset(pos)));pos+=8
                found.append({'mode':name,'encoding':encoding,'rva':hex(rva),'pointerReferences':references,
                              'contextHex':data[max(0,start-24):start+min(len(value)+32,90)].hex()})
                start+=len(value)
    print(json.dumps({'module':pathlib.Path(file).name,'modes':found},indent=2))
