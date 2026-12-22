"""AC3 evidence for b85-tier-pins. Read-only. Run from the repo root:
    python3 docs/evidence/b85-tier-pins-ac3.py [base] [head]     (defaults: 4469c7f68e beb703c6ec)
"""
import subprocess,re,json,importlib.util,collections,random,sys,pathlib,tempfile
BASE=sys.argv[1] if len(sys.argv)>1 else '4469c7f68e'
TIP=sys.argv[2] if len(sys.argv)>2 else 'beb703c6ec'
ROOT=str(pathlib.Path(__file__).resolve().parents[2])
S=tempfile.mkdtemp(prefix='b85-ac3-')+'/'
print('outputs in',S)
spec=importlib.util.spec_from_file_location('d',ROOT+'/scripts/count-assertion-free-specs.py'); d=importlib.util.module_from_spec(spec); spec.loader.exec_module(d)
def git(*a): return subprocess.run(['git','-C',ROOT,*a],capture_output=True,check=True).stdout
def tree(rev):
    out={}
    for l in git('ls-tree','-r',rev,'--','backend/src').decode().splitlines():
        meta,path=l.split('\t',1)
        if path.endswith('.spec.ts'): out[path]=meta.split()[2]
    return out
def blobs(shas):
    p=subprocess.run(['git','-C',ROOT,'cat-file','--batch'],input=('\n'.join(shas)+'\n').encode(),capture_output=True,check=True).stdout
    res={};i=0
    for s in shas:
        j=p.index(b'\n',i); n=int(p[i:j].split()[2]); res[s]=p[j+1:j+1+n].decode('utf-8','replace'); i=j+1+n+1
    return res
D,H=tree(BASE),tree(TIP)
B=blobs(sorted(set(D.values())|set(H.values())))
dc={p:d.count_source(B[s]) for p,s in D.items()}; hc={p:d.count_source(B[s]) for p,s in H.items()}
print('dev files',len(D),'blocks',sum(dc.values()),'head files',len(H),'blocks',sum(hc.values()))
gain=[(p,dc.get(p,0),hc[p]) for p in H if hc[p]>dc.get(p,0)]
print('files gaining blocks',gain)
lost={p:dc[p]-hc.get(p,0) for p in D if dc[p]>hc.get(p,0)}
print('files losing',len(lost),sum(lost.values()), 'in deleted files',sum(v for p,v in lost.items() if p not in H))
deleted=[p for p in D if p not in H]
ren=git('diff','-M','--name-status','--diff-filter=RD',BASE,TIP,'--','backend/src').decode()
print('deleted/renamed specs', [l for l in ren.splitlines() if '.spec.ts' in l])
def strip(s): return re.sub(r'/\*.*?\*/|(?<!:)//[^\n]*','',s,flags=re.S)
def cnt(s,rx): return len(re.findall(rx,strip(s)))
ex=r'\bexpect(?:Refusal\w*|\.\w+)?\(|\bexpect\w+\('
te=sum(cnt(B[s],r'\bexpect\s*\(') for s in D.values()), sum(cnt(B[s],r'\bexpect\s*\(') for s in H.values())
print('expect( total dev,head',te)
down=[]
for p in D:
    if p in H and D[p]!=H[p]:
        a,b=cnt(B[D[p]],ex),cnt(B[H[p]],ex)
        if b<a: down.append((a-b,p,a,b,cnt(B[D[p]],r'(?<![\w.])(?:it|test)\s*(?:\.each[^\n]*)?\('),cnt(B[H[p]],r'(?<![\w.])(?:it|test)\s*(?:\.each[^\n]*)?\(')))
down.sort(reverse=True)
print('spec files with fewer expect calls',len(down),'sum',sum(x[0] for x in down))
json.dump({'down':down,'lost':lost,'deleted':[(p,cnt(B[D[p]],ex),dc[p]) for p in deleted]},open(S+'ac3.json','w'),indent=1)
for x in down: print('  ',x)
# per commit
rows=[]
for line in git('log','--format=%H %P',BASE+'..'+TIP,'--','backend/src').decode().splitlines():
    pass
commits=git('log','--reverse','--no-merges','--format=%h%x09%s',BASE+'..'+TIP).decode().splitlines()
per=[]
for l in commits:
    h,s=l.split('\t',1)
    raw=git('diff-tree','-r','--no-renames','--no-commit-id',h,'--','backend/src').decode().splitlines()
    pairs=[]
    for r in raw:
        meta,path=r.split('\t',1)
        if not path.endswith('.spec.ts'): continue
        _,_,o,n,_=meta.split(); pairs.append((path,o,n))
    if not pairs: continue
    need=sorted({x for _,o,n in pairs for x in (o,n) if set(x)!={'0'}})
    bb=blobs(need)
    rem=add=0;files=0
    for p,o,n in pairs:
        a=d.count_source(bb[o]) if o in bb else 0; b=d.count_source(bb[n]) if n in bb else 0
        if a!=b: files+=1
        rem+=max(0,a-b); add+=max(0,b-a)
    if rem or add: per.append((h,rem,add,files,s))
print('commits changing counts',len(per),'removed',sum(x[1] for x in per),'added',sum(x[2] for x in per))
json.dump(per,open(S+'percommit.json','w'))
for x in sorted(per,key=lambda x:-x[1]): print(*x[:4],x[4][:110],sep=' | ')
# merges that change counts relative to every parent
for l in git('log','--merges','--format=%h %p',BASE+'..'+TIP).decode().splitlines():
    h,*ps=l.split()
    names=git('diff-tree','-c','-r','--name-only','--no-commit-id',h,'--','backend/src').decode().split()
    for n in names:
        if n.endswith('.spec.ts'):
            vals=[]
            for rev in [h,*ps]:
                try: vals.append(d.count_source(git('show',f'{rev}:{n}').decode('utf-8','replace')))
                except Exception: vals.append(None)
            if vals[0] not in vals[1:]: print('MERGE',h,n,vals)
# sample
random.seed(85)
cands=[]
for p in lost:
    if p in D:
        s=B[D[p]]
        for m in d.ASSERTION_FREE_CATCH.finditer(s): cands.append((p,s.count('\n',0,m.start())+1))
json.dump(random.sample(cands,len(cands)) ,open(S+'cands.json','w'))

# classify what the lower-count files removed
print('---CLASSIFY')
def blocks_of(src):
    # it()/test() blocks by brace matching -> (title, body)
    out=[]
    for m in re.finditer(r'(?m)^[ \t]*(?:it|test)(?:\.each\b[\s\S]{0,400}?\))?\s*\(\s*([\'"`])((?:\\.|(?!\1).)*)\1',src):
        ar=src.find('=>',m.end())
        if 0<=ar<m.end()+200 and not src[ar+2:].lstrip().startswith('{'):
            out.append((m.group(2),src[ar+2:src.index(';',ar)+1])); continue
        i=src.find('{',ar if 0<=ar<m.end()+200 else m.end()); depth=0;j=i
        while j<len(src):
            c=src[j]
            if c=='{': depth+=1
            elif c=='}':
                depth-=1
                if depth==0: break
            j+=1
        out.append((m.group(2),src[i:j+1]))
    return out
vac=collections.Counter(); nonvac=[]
for n,p,a,b,*_ in down:
    da=blocks_of(B[D[p]]); ha=blocks_of(B[H[p]])
    hn=collections.Counter(t for t,_ in ha)
    gone=[]
    seen=collections.Counter()
    for t,body in da:
        seen[t]+=1
        if seen[t]>hn[t]: gone.append((t,body))
    g_exp=sum(cnt(body,ex) for t,body in gone)
    def vacuous(t,body):
        es=re.findall(r'expect\s*\([^;]*;',strip(body))
        return all(re.fullmatch(r'expect\s*\(\s*[\w.]+\s*\)\s*\.(?:toBeDefined|toBeTruthy|toBeInstanceOf\(\s*\w+\s*\))\s*(?:\(\s*\))?\s*;',e) for e in es)
    nv=[(t,cnt(body,ex)) for t,body in gone if not vacuous(t,body) and cnt(body,ex)]
    vac['gone_tests']+=len(gone); vac['gone_vacuous_or_empty']+=len(gone)-len(nv)
    if nv: nonvac.append((p,n,nv))
    elif n>g_exp: nonvac.append((p,n,[('<no removed test explains; expects dropped inside surviving tests>',n-g_exp)]))
    else: vac['files_explained_by_vacuous_only']+=1
print(dict(vac),'files needing a look',len(nonvac))
for p,n,nv in nonvac: print(p.replace('backend/src/',''),n,[(t[:80],c) for t,c in nv][:8])

print('---SURVIVING')
for n,p,a,b,*_ in down:
    da=collections.defaultdict(list); ha=collections.defaultdict(list)
    for t,body in blocks_of(B[D[p]]): da[t].append(cnt(body,ex))
    for t,body in blocks_of(B[H[p]]): ha[t].append(cnt(body,ex))
    for t in da:
        if t in ha and sum(ha[t])<sum(da[t]) : print('SURV',p.replace('backend/src/',''),repr(t[:100]),sum(da[t]),'->',sum(ha[t]))
for p,t in [('transport/transport-trips.service.spec.ts','is defined'),('transport/transport-routes.service.spec.ts','should be defined'),('boarding/boarding-rooms.service.spec.ts','should be defined'),('fee-structures','')]:
    for k in D:
        if k.endswith(p):
            for tt,body in blocks_of(B[D[k]]):
                if tt==t: print(p,body[:300])

print('---GONE')
g=[]
for n,p,a,b,*_ in down:
    hn=collections.Counter(t for t,_ in blocks_of(B[H[p]])); seen=collections.Counter()
    for t,body in blocks_of(B[D[p]]):
        seen[t]+=1
        if seen[t]>hn[t]: g.append((p,t,body))
nd=[x for x in g if not re.search(r'defined',x[1],re.I)]
print('gone',len(g),'title-says-defined',len(g)-len(nd),'other',len(nd))
for p,t,_ in nd: print(p.replace('backend/src/',''),'|',t[:90])

print('---ALL')
surv=[];gone=0;filesg=0
for p in D:
    if p in H and D[p]!=H[p]:
        da=collections.defaultdict(list); ha=collections.defaultdict(list)
        for t,body in blocks_of(B[D[p]]): da[t].append(cnt(body,ex))
        for t,body in blocks_of(B[H[p]]): ha[t].append(cnt(body,ex))
        g=sum(max(0,len(da[t])-len(ha.get(t,[]))) for t in da); gone+=g; filesg+=g>0
        for t in da:
            if t in ha and sum(ha[t])<sum(da[t]) and len(ha[t])>=len(da[t]): surv.append((p.replace('backend/src/',''),t[:100],sum(da[t]),sum(ha[t])))
print('changed specs',sum(1 for p in D if p in H and D[p]!=H[p]),'gone declarations',gone,'in files',filesg)
print('surviving-title tests with fewer expect',len(surv))
for x in surv: print(x)

print('---SAMPLE')
random.seed(20261222)
files=random.sample(sorted(lost),20)
out=[]
for p in files:
    s=B[D[p]]; ms=list(d.ASSERTION_FREE_CATCH.finditer(s)); m=random.choice(ms); line=s.count('\n',0,m.start())+1
    titles=list(re.finditer(r'(?m)^[ \t]*(?:it|test)(?:\.each\b[\s\S]{0,400}?\))?\s*\(\s*([\'"`])((?:\\.|(?!\1).)*)\1',s[:m.start()]))
    title=titles[-1].group(2)
    ordinal=sum(1 for x in titles if x.group(2)==title)
    hb=[b for t,b in blocks_of(B[H[p]]) if t==title]
    commits=git('log','--reverse','--no-merges','--format=%h',BASE+'..'+TIP,'--',p).decode().split()
    who=None
    for c in commits:
        try: cur=git('show',f'{c}:{p}').decode('utf-8','replace'); prev=git('show',f'{c}^:{p}').decode('utf-8','replace')
        except Exception: continue
        def has(x): 
            bl=[b for t,b in blocks_of(x) if t==title]
            return len(bl)>=ordinal and bool(d.ASSERTION_FREE_CATCH.search(bl[ordinal-1]))
        if has(prev) and not has(cur): who=c;break
    if len(hb)>=ordinal:
        body=hb[ordinal-1]
        exps=[l.strip() for l in body.splitlines() if re.search(r'expect|resolves|rejects',l)]
        why=f'same title survives; swallow removed, now {cnt(body,ex)} expect call(s): {exps[0][:90] if exps else "NONE"}'
        newline=B[H[p]].count('\n',0,B[H[p]].find(body))+1
        why+=f' (head line {newline})'
    else:
        why='test declaration no longer exists under this title'
    out.append((p.replace('backend/src/',''),line,title[:80],who,why))
for o in out: print(json.dumps(o))
json.dump(out,open(S+'sample.json','w'))
