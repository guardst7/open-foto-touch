"""Synthetic reference for one legacy profile-dependent coefficient generator.

Stock basis arrays remain private evidence, never application assets. The ABI
was traced through the complete callee and its caller: eight integer slots,
followed by two writable pointers to 257 unsigned 16-bit coefficients.
"""
import ctypes,hashlib,json,os,pathlib,random,runpy,struct,subprocess,sys
from research_output import report_path
shared=runpy.run_path(str(pathlib.Path(__file__).with_name('nikon-profile-oracle.py')))
ROOT,MODULE,EXPECTED=(shared[k] for k in ['ROOT','RENDER','RENDER_HASH'])

def worker():
    if hashlib.sha256(MODULE.read_bytes()).hexdigest()!=EXPECTED:raise RuntimeError('Wrong native build.')
    cookie=os.add_dll_directory(str(ROOT));library=ctypes.WinDLL(str(MODULE))
    generate=ctypes.CFUNCTYPE(ctypes.c_int,*([ctypes.c_int]*8),ctypes.c_void_p,ctypes.c_void_p)(library._handle+0x12c550)
    def call(args,alias=False):
        size=64+514+64;sentinel=b'\xa5'*size
        first=ctypes.create_string_buffer(sentinel,size)
        second=first if alias else ctypes.create_string_buffer(sentinel,size)
        result=generate(*args,ctypes.addressof(first)+64,ctypes.addressof(second)+64)
        for buf in [first,second]:
            if buf.raw[:64]!=sentinel[:64] or buf.raw[-64:]!=sentinel[-64:]:raise RuntimeError('Output guard changed.')
        if result==-1:
            if first.raw!=sentinel or second.raw!=sentinel:raise RuntimeError('Invalid case changed outputs.')
            return result,None
        if result!=257 or first.raw!=second.raw:raise RuntimeError('Unexpected length or duplicate output.')
        return result,list((ctypes.c_uint16*257).from_buffer(first,64))

    rng=random.Random(5103);bases=[];cases=[];coefficient_examples=[];guarded_calls=0
    ids=[1,962,195,1613,1158,1223,654]
    modes=[2,3,4,5,10,11,12]
    scales=[-2147483648,-2147483647,-2048,-80,-33,-32,-31,-1,1,15,31,32,33,64,80,2048,2147483647]
    for camera in [0,1,0x10e,0x41a,0x41b,0x41c]:
        for family,(mode,identifier) in enumerate(zip(modes,ids)):
            _,positive=call([camera,1,mode,identifier,0,0,20,32]);guarded_calls+=1
            _,negative=call([camera,1,mode,identifier,0,0,20,-32]);guarded_calls+=1
            base_index=len(bases)
            bases.append({'cameraCode':camera,'family':family,'positive':positive,'negative':negative})
            settings=[[1,0,index+1,20,0] for index in range(41)]
            settings += [[1,0,0,20,scale] for scale in scales]
            settings += [[control,flag,specified,fallback,0]
                         for control in [0,1] for flag in [0,1]
                         for specified,fallback in [(0,0),(0,20),(0,40),(1,20),(20,20),(41,20)]]
            for control,flag,specified,fallback,scale in settings:
                args=[camera,control,mode,identifier,flag,specified,fallback,scale]
                _,values=call(args);guarded_calls+=1
                encoded=struct.pack('<257H',*values)
                cases.append({'basis':base_index,'args':args,'sha256':hashlib.sha256(encoded).hexdigest()})
                if scale:
                    basis=negative if scale<0 else positive
                    magnitude=ctypes.c_int(-scale if scale<0 else scale).value
                    for i in rng.sample(range(257),4):coefficient_examples.append([basis[i],magnitude,values[i]])
            args=[camera,1,mode,identifier,0,0,20,32]
            _,aliased=call(args,alias=True);guarded_calls+=1
            if aliased!=positive:raise RuntimeError('Aliased output differs.')
    invalid=[]
    for args in [[0,-1,4,195,0,0,20,32],[0,20,4,195,0,0,20,32],
                 [0,1,6,195,0,0,20,32],[0,1,9,999,0,0,20,32]]:
        result,_=call(args);guarded_calls+=1
        if result!=-1:raise RuntimeError('Invalid selector unexpectedly accepted.')
        invalid.append({'args':args,'return':result,'outputsPreserved':True})
    coefficient_examples=list({tuple(row):None for row in coefficient_examples})
    rng.shuffle(coefficient_examples)
    # Unordered scalar examples retain no profile or table-position mapping.
    examples=[list(row) for row in coefficient_examples[:256]]
    print(json.dumps({'scope':'one encoded coefficient generator; stock basis arrays are private reference data',
                      'bases':bases,'cases':cases,'coefficientExamples':examples,'invalidCases':invalid,
                      'guardedCalls':guarded_calls,'aliasedOutputCases':len(bases)},separators=(',',':')))

if __name__=='__main__':
    if '--worker' in sys.argv:worker()
    else:
        output=report_path('nikon-coefficient-oracle.private.json')
        result=subprocess.run([sys.executable,__file__,'--worker'],capture_output=True,text=True,timeout=30)
        if result.returncode:raise SystemExit(f'Native coefficient probe failed: {result.returncode}\n{result.stderr[:1000]}')
        with output.open('x',encoding='utf-8') as evidence:evidence.write(result.stdout)
        report=json.loads(result.stdout)
        print(json.dumps({'bases':len(report['bases']),'tables':len(report['cases']),
                          'coefficientOutputs':len(report['cases'])*257,'guardedCalls':report['guardedCalls'],
                          'invalidCases':len(report['invalidCases']),'aliasedOutputCases':report['aliasedOutputCases']}))
