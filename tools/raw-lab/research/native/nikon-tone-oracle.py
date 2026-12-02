"""Disposable-process reference probe for the scoped ViewNX custom-tone decoder.

Synthetic parameters only. Does not read photos or modify installed files.
Run only against the exact inspected binary fingerprint and ABI.
"""
import ctypes
import hashlib
import json
import os
import pathlib
import random
import subprocess
import sys
from research_output import report_path

ROOT = pathlib.Path(r'C:\Program Files\Nikon\ViewNX 2\ViewNX 2')
MODULE = ROOT / 'Services' / 'picture_control.n5m'
EXPECTED = '807da2c538cf9183d8b0833ed39e37de1f719fc74d79b2afea1e0c091a4b2dbd'


def worker():
    if hashlib.sha256(MODULE.read_bytes()).hexdigest() != EXPECTED:
        raise RuntimeError('Inspected module fingerprint changed; refusing native probe.')
    cookie = os.add_dll_directory(str(ROOT))
    library = ctypes.WinDLL(str(MODULE))
    # Static trace established an x64 member helper with receiver and payload pointers.
    decoder = ctypes.CFUNCTYPE(ctypes.c_void_p, ctypes.c_void_p, ctypes.c_void_p)(library._handle + 0xdd40)
    rng = random.Random(5100)
    cases = [[0, 255, 0, 255, 1, 0], [255, 0, 255, 0, 0, 0],
             [128, 128, 128, 128, 255, 255], [0, 255, 0, 255, 1, 50],
             [254, 255, 254, 255, 0, 1], [0, 0, 0, 0, 2, 99]]
    cases += [[rng.randrange(256) for _ in range(6)] for _ in range(120)]
    results = []
    # Keep receiver allocations alive until process exit; native allocations are
    # reclaimed by the OS rather than guessing undocumented destructor signatures.
    receivers = []
    for values in cases:
        receiver = ctypes.create_string_buffer(1024)
        receivers.append(receiver)
        payload = bytearray(578)
        payload[2:8] = bytes(values)
        native_payload = ctypes.create_string_buffer(bytes(payload))
        error = decoder(ctypes.addressof(receiver), ctypes.addressof(native_payload))
        if error:
            raise RuntimeError('Native decoder returned an error.')
        container = ctypes.c_void_p.from_address(ctypes.addressof(receiver)+0x80).value
        if not container or ctypes.c_uint32.from_address(container+0x18).value != 1:
            raise RuntimeError('Unexpected curve collection layout.')
        array = ctypes.c_void_p.from_address(container+8).value
        curve = ctypes.c_void_p.from_address(array).value
        values_at = lambda positions: [ctypes.c_double.from_address(curve+p).value for p in positions]
        results.append({'input': values, 'inputRange': values_at([0x48, 0x58]),
                        'outputRange': values_at([0x60, 0x68]), 'gamma': values_at([0x50])[0],
                        'gammaLimits': values_at([0x150, 0x158])})
    print(json.dumps({'scope': 'custom-tone parameter normalization; no image rendering', 'cases': results}, indent=2))


if __name__ == '__main__':
    if '--worker' in sys.argv:
        worker()
    else:
        output = report_path('nikon-tone-oracle.private.json')
        result = subprocess.run([sys.executable, __file__, '--worker'], capture_output=True, text=True, timeout=20)
        if result.returncode:
            raise SystemExit(f'Isolated native probe failed: {result.returncode}\n{result.stderr[:1000]}')
        with output.open('x', encoding='utf-8') as evidence: evidence.write(result.stdout)
        report = json.loads(result.stdout)
        print(json.dumps({'passedNativeCases': len(report['cases']), 'examples': report['cases'][:6]}, indent=2))
