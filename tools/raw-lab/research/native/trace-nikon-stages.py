"""Static stage discovery using string cross-references and PE unwind boundaries."""
import bisect
import json
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent / 'python-tools'))
import capstone
import pefile

target = pathlib.Path(sys.argv[1])
pe = pefile.PE(str(target))
data = target.read_bytes()
base = pe.OPTIONAL_HEADER.ImageBase
interesting = {}
for dll in getattr(pe, 'DIRECTORY_ENTRY_IMPORT', []):
    for symbol in dll.imports:
        if symbol.name in (b'pow', b'log', b'exp', b'sqrt'):
            interesting[symbol.address-base] = 'import:'+symbol.name.decode('ascii')
string_matches = [(m.start(),m.group().decode('ascii')) for m in re.finditer(rb'[\x20-\x7e]{5,}',data)]
string_matches += [(m.start(),m.group().decode('utf-16le')) for m in re.finditer(rb'(?:[\x20-\x7e]\x00){5,}',data)]
for position,text in string_matches:
    if re.search(r'(?i)(gamma table|picture control structure|PictureControl|DLighting|D-Lighting|white balance|gamma|tone.?curve|Spica|Easy Sharpening|^VIVID$|^STANDARD$|^NEUTRAL$|^PORTRAIT$|^LANDSCAPE$|^MONOCHROME$)', text) and len(text) < 200:
        try:
            interesting[pe.get_rva_from_offset(position)] = text
        except pefile.PEFormatError:
            pass
functions = [(e.struct.BeginAddress, e.struct.EndAddress) for e in getattr(pe, 'DIRECTORY_ENTRY_EXCEPTION', [])]
functions.sort()
starts = [a for a, b in functions]
refs = []
dis = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_64)
dis.skipdata = True
for section in pe.sections:
    if not section.Characteristics & 0x20000000:
        continue
    for address, size, mnemonic, operands in dis.disasm_lite(section.get_data(), base+section.VirtualAddress):
        if 'rip' not in operands:
            continue
        m = re.search(r'rip ([+-]) (0x[0-9a-f]+|\d+)', operands)
        if not m:
            continue
        rva = address+size-base + (1 if m[1] == '+' else -1)*int(m[2], 0)
        if rva not in interesting:
            continue
        index = bisect.bisect_right(starts, address-base)-1
        function = functions[index] if index >= 0 and address-base < functions[index][1] else None
        refs.append({'at': hex(address-base), 'text': interesting[rva], 'stringRva': hex(rva),
                     'function': [hex(v) for v in function] if function else None})

result = {'module': target.name, 'base': hex(base), 'matchedStrings': len(interesting), 'references': refs}
print(json.dumps(result, indent=2))
