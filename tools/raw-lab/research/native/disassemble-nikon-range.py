"""Disassemble one bounded code range from an installed PE; never execute it."""
import pathlib
import re
import sys
sys.path.insert(0, str(pathlib.Path(__file__).parent / 'python-tools'))
import capstone
import pefile

pe = pefile.PE(sys.argv[1])
base = pe.OPTIONAL_HEADER.ImageBase
start, end = int(sys.argv[2], 0), int(sys.argv[3], 0)
labels = {}
for dll in getattr(pe, 'DIRECTORY_ENTRY_IMPORT', []):
    for symbol in dll.imports:
        labels[symbol.address] = dll.dll.decode()+':'+(symbol.name.decode() if symbol.name else '#'+str(symbol.ordinal))
for symbol in getattr(getattr(pe, 'DIRECTORY_ENTRY_EXPORT', None), 'symbols', []):
    labels[base+symbol.address] = symbol.name.decode() if symbol.name else '#'+str(symbol.ordinal)
dis = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_64)
for address, size, mnemonic, operands in dis.disasm_lite(pe.get_data(start, end-start), base+start):
    note = ''
    m = re.search(r'rip ([+-]) (0x[0-9a-f]+|\d+)', operands)
    if m:
        target = address+size+(1 if m[1] == '+' else -1)*int(m[2], 0)
        note = f' ; RVA {target-base:x} '+labels.get(target, '')
    elif mnemonic in ('call', 'jmp') and operands.startswith('0x'):
        note = ' ; '+labels.get(int(operands, 16), '')
    print(f'{address-base:08x}: {mnemonic:8s} {operands}{note}')
