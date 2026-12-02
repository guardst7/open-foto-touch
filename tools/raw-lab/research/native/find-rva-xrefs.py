import bisect,pathlib,re,sys
sys.path.insert(0,str(pathlib.Path(__file__).parent/'python-tools'))
import capstone,pefile
p=pefile.PE(sys.argv[1]); base=p.OPTIONAL_HEADER.ImageBase
low,high=int(sys.argv[2],0),int(sys.argv[3],0)
functions=sorted((e.struct.BeginAddress,e.struct.EndAddress) for e in p.DIRECTORY_ENTRY_EXCEPTION)
starts=[a for a,b in functions]
dis=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_64);dis.skipdata=True
for section in p.sections:
    if not section.Characteristics & 0x20000000: continue
    for address,size,mnemonic,operands in dis.disasm_lite(section.get_data(),base+section.VirtualAddress):
        m=re.search(r'rip ([+-]) (0x[0-9a-f]+|\d+)',operands)
        if m:
            target=address+size-base+(1 if m[1]=='+' else -1)*int(m[2],0)
        elif mnemonic in ('call','jmp') and operands.startswith('0x'):
            target=int(operands,16)-base
        else: continue
        if not low<=target<high: continue
        index=bisect.bisect_right(starts,address-base)-1
        function=functions[index] if index>=0 and address-base<functions[index][1] else None
        print(hex(address-base),mnemonic,operands,'=>',hex(target),'function',tuple(hex(v) for v in function) if function else None)
