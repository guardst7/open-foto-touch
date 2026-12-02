"""Reference-only evaluation of synthetic custom curves, in an isolated process."""
import ctypes
import hashlib
import json
import math
import os
import pathlib
import random
import runpy
import subprocess
import sys
from research_output import report_path

shared = runpy.run_path(str(pathlib.Path(__file__).with_name('nikon-tone-oracle.py')))
ROOT, MODULE, EXPECTED = (shared[k] for k in ['ROOT', 'MODULE', 'EXPECTED'])


def worker():
    if hashlib.sha256(MODULE.read_bytes()).hexdigest() != EXPECTED:
        raise RuntimeError('Native module fingerprint changed.')
    cookie = os.add_dll_directory(str(ROOT))
    library = ctypes.WinDLL(str(MODULE))
    decode = ctypes.CFUNCTYPE(ctypes.c_void_p, ctypes.c_void_p, ctypes.c_void_p)(library._handle+0xdd40)
    evaluate = ctypes.CFUNCTYPE(None, ctypes.c_void_p, ctypes.POINTER(ctypes.c_double), ctypes.c_double, ctypes.c_double, ctypes.c_double)(library._handle+0x1cb80)
    definitions = [
        ('identity', [0,255,0,255,1,0], [[0,0],[255,255]]),
        ('gamma150', [0,255,0,255,1,50], [[0,0],[255,255]]),
        ('gamma005', [0,255,0,255,0,5], [[0,0],[255,255]]),
        ('gamma2000', [0,255,0,255,20,0], [[0,0],[255,255]]),
        ('s-curve', [0,255,0,255,1,0], [[0,0],[64,32],[192,224],[255,255]]),
        ('nonmonotone', [0,255,0,255,1,0], [[50,210],[128,20],[200,235]]),
        ('input-range', [32,220,16,240,1,50], [[64,50],[192,220]]),
        ('unsorted', [0,255,0,255,1,0], [[192,210],[64,40],[128,130]]),
        ('duplicate', [0,255,0,255,1,0], [[100,80],[100,180],[128,120]]),
        ('endpoint-overrides', [0,255,0,255,1,0], [[0,30],[255,220]]),
        ('near-duplicate', [0,255,0,255,1,0], [[127,0],[128,255],[129,0]]),
        ('inverted-endpoints', [240,20,200,10,0,5], [[250,80],[254,190]])
    ]
    for label, seed in [('development',5101),('holdout',5102)]:
        rng = random.Random(seed)
        for i in range(32):
            count = rng.randrange(2,21)
            points = [[x,rng.randrange(256)] for x in rng.sample(range(1,255),count)]
            low, high = rng.randrange(0,50), rng.randrange(205,256)
            definitions.append((f'{label}-{i+1}', [low,high,0,255,rng.randrange(0,4),rng.randrange(100)],points))
    records, receivers = [], []
    for name, parameters, points in definitions:
        payload = bytearray(578); payload[2:8] = bytes(parameters); payload[8] = len(points)
        for i,point in enumerate(points): payload[9+i*2:11+i*2] = bytes(point)
        receiver = ctypes.create_string_buffer(1024); receivers.append(receiver)
        source = ctypes.create_string_buffer(bytes(payload))
        if decode(ctypes.addressof(receiver),ctypes.addressof(source)):
            raise RuntimeError('Native parameter decoder failed.')
        collection = ctypes.c_void_p.from_address(ctypes.addressof(receiver)+0x80).value
        array = ctypes.c_void_p.from_address(collection+8).value
        curve = ctypes.c_void_p.from_address(array).value
        count = ctypes.c_int.from_address(curve+0x70).value
        if count < 2: raise RuntimeError(f'Curve has fewer than two distinct points: {name}')
        gamma = ctypes.c_double.from_address(curve+0x50).value
        low, high = [ctypes.c_double.from_address(curve+p).value for p in [0x48,0x58]]
        inputs = [i/512 for i in range(513)]
        inputs += [-.1,1.1,low,high,low-1e-9,low+1e-9,high-1e-9,high+1e-9]
        inputs += [point[0]/255 for point in points]
        inputs += [low+(high-low)*point[0]/255 for point in points]
        values = []
        for x in inputs:
            value = ctypes.c_double(math.nan)
            evaluate(curve,ctypes.byref(value),x,x,gamma)
            if not math.isfinite(value.value): raise RuntimeError(f'Nonfinite native output: {name}, {x}')
            values.append(value.value)
        count = ctypes.c_int.from_address(curve+0x70).value
        storage = ctypes.c_void_p.from_address(curve+0x78).value
        state = [[ctypes.c_double.from_address(storage+i*48+j).value for j in [0,8]]
                 + [ctypes.c_double.from_address(storage+i*48+40).value if count > 2 else None] for i in range(count)]
        records.append({'name':name,'parameters':parameters,'controlPoints':points,'inputs':inputs,'values':values,'normalizedPointsAndTangents':state})
    print(json.dumps({'scope':'normalized scalar curve evaluator, not complete image renderer','cases':records},separators=(',',':')))


if __name__ == '__main__':
    if '--worker' in sys.argv:
        worker()
    else:
        output = report_path('nikon-curve-oracle.private.json')
        result = subprocess.run([sys.executable,__file__,'--worker'],capture_output=True,text=True,timeout=30)
        if result.returncode: raise SystemExit(f'Isolated curve probe failed: {result.returncode}\n{result.stderr[:1000]}')
        with output.open('x',encoding='utf-8') as evidence: evidence.write(result.stdout)
        report = json.loads(result.stdout)
        print(json.dumps({'curves':len(report['cases']),'evaluations':sum(len(c['values']) for c in report['cases']),
                          'examples':[{'name':c['name'],'midpoint':c['values'][256],'pointsAndTangents':c['normalizedPointsAndTangents']} for c in report['cases'][:7]]},indent=2))
