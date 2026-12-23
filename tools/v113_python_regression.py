"""Independent stdlib-only regression runner; never grants release approval."""
import hashlib, importlib, json, pathlib, sys, tempfile, platform
PINS = {"opening_gate.py":"9aad12474e48a0d5e855ce1c4a7a376d7b4cd275","novel_prose_lint.py":"08dc0b5c0de632c5c13e816381dcb0b5ad1fc4b3","ks773_epilogue_509_guard.py":"064f0731b6e1f3d393b5f91729587d1baca438e1"}
def fixture(n):
    return '# 《역시 내 홍콩경찰 생활은 잘못됐다》\n## 제588화 시험\n'+'\n\n'.join(['*'+'가'*40+'*']*n)+'\n---\n'+'\n'.join('### '+str(i)+'장. 시험\n'+'나'*4100 for i in range(1,11))+'\n### 에필로그. 시험\n'+'\n\n'.join(['*'+'다'*50+'*']*7)+'\n**— 제588화 R1 끝.**'
def main():
    root=pathlib.Path(sys.argv[1])
    with tempfile.TemporaryDirectory() as tmp:
        evidence=[]
        for name, pin in PINS.items():
            data=(root/name).read_bytes()
            blob=hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest()
            if blob!=pin:
                raise ValueError('UNREVIEWED_PYTHON '+name)
            (pathlib.Path(tmp)/name).write_bytes(data)
            evidence.append(dict(name=name,blob=blob,sha256=hashlib.sha256(data).hexdigest(),bytes=len(data)))
        sys.path.insert(0,tmp)
        lint=importlib.import_module('novel_prose_lint').lint_text
        guard=importlib.import_module('ks773_epilogue_509_guard').check
        cases=[fixture(3),fixture(2),fixture(3).replace('제588화 R1 끝.','제589화 R1 끝.')]
        results=[dict(lexical=lint(t,require_review=False),epilogue=guard(t,588)) for t in cases]
        a,b,c=results
        tests=[a['lexical']['issue_count']==0 and a['epilogue']['status']=='PASS', any(x['code']=='NARRATIVE_PROLOGUE_MISSING' for x in b['lexical']['issues']) and b['epilogue']['status']=='PASS',c['epilogue']['status']=='FAIL']
        print(json.dumps(dict(schema='studio-python-regression-v113',runtime=platform.python_version(),tools=evidence,fixtures=[hashlib.sha256(t.encode('utf-8')).hexdigest() for t in cases],tests=tests,results=results,release='LOCKED',officialAdmission=False),ensure_ascii=False))
        return 0 if all(tests) else 1
if __name__=='__main__':
    sys.exit(main())
