"""Read-only PE interface inspection. Does not load or execute vendor binaries."""
import json
import pathlib
import re
import struct
import sys


def inspect(file):
    data = pathlib.Path(file).read_bytes()
    u16 = lambda p: struct.unpack_from('<H', data, p)[0]
    u32 = lambda p: struct.unpack_from('<I', data, p)[0]
    pe = u32(0x3c)
    if data[pe:pe+4] != b'PE\0\0':
        raise ValueError('Not a PE binary')
    machine, count, optional_size = u16(pe+4), u16(pe+6), u16(pe+20)
    optional = pe+24
    directories = optional + (112 if u16(optional) == 0x20b else 96)
    section_start = optional+optional_size
    sections = []
    for index in range(count):
        p = section_start+index*40
        sections.append((data[p:p+8].rstrip(b'\0').decode('ascii'), u32(p+12), u32(p+8), u32(p+20), u32(p+16)))

    def offset(rva):
        for name, address, virtual_size, raw, size in sections:
            if address <= rva < address+max(virtual_size, size):
                return raw+rva-address
        if rva < u32(optional+60):
            return rva
        raise ValueError(f'Unmapped RVA {rva:x}')

    def string(rva):
        start = offset(rva)
        return data[start:data.index(0, start)].decode('ascii', errors='replace')

    exports = []
    export_rva, export_size = u32(directories), u32(directories+4)
    if export_rva:
        p = offset(export_rva)
        base, functions, names = u32(p+16), u32(p+20), u32(p+24)
        function_table, name_table, ordinal_table = offset(u32(p+28)), offset(u32(p+32)), offset(u32(p+36))
        named = {}
        for i in range(names):
            named[u16(ordinal_table+2*i)] = string(u32(name_table+4*i))
        for index in range(functions):
            address = u32(function_table+4*index)
            if address:
                exports.append({'ordinal': base+index, 'name': named.get(index), 'rva': hex(address),
                                **({'forwarder': string(address)} if export_rva <= address < export_rva+export_size else {})})
    imports = {}
    import_rva = u32(directories+8)
    wide = u16(optional) == 0x20b
    stride = 8 if wide else 4
    if import_rva:
        p = offset(import_rva)
        while data[p:p+20] != bytes(20):
            dll = string(u32(p+12))
            table = offset(u32(p) or u32(p+16))
            values = []
            i = 0
            while True:
                v = struct.unpack_from('<Q' if wide else '<I', data, table+i*stride)[0]
                if not v:
                    break
                values.append(f'ordinal:{v & 65535}' if v >> (63 if wide else 31) else string(v+2))
                i += 1
            imports[dll] = values
            p += 20
    strings = re.findall(rb'[\x20-\x7e]{7,}', data)
    interesting = [s.decode('ascii') for s in strings if re.search(rb'(?i)(NEF|demosaic|white.?balance|picture.?control|active.?d.?lighting|raw.?image|RCSig|\.pdb$|\.cpp$)', s)]
    return {'file': str(file), 'bytes': len(data), 'machine': hex(machine), 'pe64': wide,
            'managed': bool(u32(directories+14*8)), 'sections': sections, 'exports': exports,
            'imports': imports, 'interestingStrings': interesting[:100]}


if __name__ == '__main__':
    result = [inspect(file) for file in sys.argv[1:]]
    print(json.dumps(result, indent=2))
