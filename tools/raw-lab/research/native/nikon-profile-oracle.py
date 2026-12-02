"""Synthetic profile dispatch reference; no photographs or application settings."""
import ctypes,hashlib,json,os,pathlib,runpy,subprocess,sys
from research_output import report_path
shared=runpy.run_path(str(pathlib.Path(__file__).with_name('nikon-tone-oracle.py')))
ROOT,CONTROL,CONTROL_HASH=(shared[k] for k in ['ROOT','MODULE','EXPECTED'])
RENDER=ROOT/'Services'/'image_render.n5m'
RENDER_HASH='132dff9c894fb6deea5255b5a998739cb23bee561fa821ef77b3befb9ce7613e'

def worker():
    for file,expected in [(CONTROL,CONTROL_HASH),(RENDER,RENDER_HASH)]:
        if hashlib.sha256(file.read_bytes()).hexdigest()!=expected:raise RuntimeError('Module fingerprint changed.')
    cookie=os.add_dll_directory(str(ROOT))
    control=ctypes.WinDLL(str(CONTROL));render=ctypes.WinDLL(str(RENDER))
    select=ctypes.CFUNCTYPE(ctypes.c_int,ctypes.c_int,ctypes.c_int)(render._handle+0x12c1d0)
    stock_index=ctypes.CFUNCTYPE(ctypes.c_int,ctypes.c_void_p,ctypes.c_int)(control._handle+0x109f0)
    reset=ctypes.CFUNCTYPE(ctypes.c_void_p,ctypes.c_void_p,ctypes.c_bool)(control._handle+0xc7e0)
    ids=[1,0x3c2,0xc3,0x64d,0x486,0x4c7,0x28e,0x14,0x3d5,0xd6]
    modes=list(range(16))+[-1,-2147483648,2147483647]
    dispatch=[]
    for mode in modes:
        digest=hashlib.sha256(bytes(select(mode,value)+1 for value in range(65536))).hexdigest()
        dispatch.append({'mode':mode,'idCount':65536,'sha256':digest,
                         'knownIds':[[value,select(mode,value)] for value in ids]})
    defaults=[];stock=[];receivers=[]
    for kind in [1,2]:
        receiver=ctypes.create_string_buffer(2048);receivers.append(receiver)
        ctypes.c_uint32.from_buffer(receiver,0x178).value=kind
        digest=hashlib.sha256(bytes(stock_index(ctypes.addressof(receiver),value) for value in range(65536))).hexdigest()
        stock.append({'kind':kind,'idCount':65536,'sha256':digest})
        for identifier in ids:
            obj=ctypes.create_string_buffer(2048);receivers.append(obj)
            ctypes.c_uint32.from_buffer(obj,0x178).value=kind
            ctypes.c_uint16.from_buffer(obj,8).value=identifier
            ctypes.c_uint16.from_buffer(obj,0x150).value=2
            if reset(ctypes.addressof(obj),True):raise RuntimeError('Native reset failed.')
            defaults.append({'kind':kind,'id':identifier,'index':stock_index(ctypes.addressof(obj),identifier),
                             'name':obj.raw[10:30].split(b'\0',1)[0].decode('ascii'),
                             'scalars':[ctypes.c_double.from_buffer(obj,offset).value for offset in [0x98,0x38,0x48,0x28,0x60,0x50]]})
    print(json.dumps({'scope':'profile classification/default state, not complete profile rendering',
                      'dispatch':dispatch,'stockIndex':stock,'defaults':defaults},indent=2))

if __name__=='__main__':
    if '--worker' in sys.argv:worker()
    else:
        output=report_path('nikon-profile-oracle.private.json')
        result=subprocess.run([sys.executable,__file__,'--worker'],capture_output=True,text=True,timeout=30)
        if result.returncode:raise SystemExit(f'Native dispatch probe failed: {result.returncode}\n{result.stderr[:1000]}')
        with output.open('x',encoding='utf-8') as evidence:evidence.write(result.stdout)
        report=json.loads(result.stdout)
        print(json.dumps({'dispatchCases':sum(r['idCount'] for r in report['dispatch']),
                          'stockIndexCases':sum(r['idCount'] for r in report['stockIndex']),
                          'defaults':report['defaults']},indent=2))
