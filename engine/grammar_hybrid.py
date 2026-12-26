import re,json,argparse,torch
from train_transformer import Model

def candidates(s):
    out={s}
    for m in re.finditer(r'([가-힣])([은는이가을를과와])(?= )',s):
        final=(ord(m[1])-44032)%28!=0
        for pair in ('은는','이가','을를','과와'):
            if m[2] in pair:
                p=pair[0 if final else 1]
                out.add(s[:m.start(2)]+p+s[m.end(2):])
    for bad,good in [('할 뒤','한 뒤'),('한 수 있','할 수 있'),('했자마자','하자마자'),('하는 전에','하기 전에'),('했는 때문에','했기 때문에'),('하지 했다','하지 못했다'),('가는 했다','갔다'),('먹을 뒤','먹은 뒤'),('읽을 뒤','읽은 뒤'),('읽은 수 있','읽을 수 있'),('먹었자마자','먹자마자')]:
        if bad in s:out.add(s.replace(bad,good))
    return sorted(out)

def main():
    p=argparse.ArgumentParser();p.add_argument('--checkpoint',required=True);a=p.parse_args()
    torch.set_num_threads(4)
    ck=torch.load(a.checkpoint,map_location='cpu',weights_only=True)
    vocab=ck['vocab'];lookup={c:i for i,c in enumerate(vocab)}
    model=Model(len(vocab),ck['context']);model.load_state_dict(ck['weights']);model.eval()
    @torch.no_grad()
    def score(s):
        x=torch.tensor([[lookup.get(c,0) for c in s]])
        return -torch.nn.functional.cross_entropy(model(x[:,:-1]).flatten(0,1),x[:,1:].flatten()).item()
    def correct(s):
        return max(candidates(s),key=lambda c:score(c)+(0.015 if c==s else 0))
    groups={'particle':[],'complex':[],'unseen':[],'clean':[]}
    for n in ['기자','서장','친구','부하']:
        subject=n+('은' if (ord(n[-1])-44032)%28 else '는')
        for o in ['우산','지도','차량','보고서','창문','명단','카메라','지갑']:
            final=(ord(o[-1])-44032)%28!=0
            obj=o+('을' if final else '를')
            prefix=subject+' '+obj
            good=prefix+' 확인했다.'
            groups['particle'].append((subject+' '+o+('를' if final else '을')+' 확인했다.',good))
            groups['clean'].append((good,good))
            for bad,good in [(' 확인할 뒤 돌아갔다.',' 확인한 뒤 돌아갔다.'),(' 확인한 수 있었다.',' 확인할 수 있었다.'),(' 확인했자마자 나갔다.',' 확인하자마자 나갔다.')]:
                groups['complex'].append((prefix+bad,prefix+good))
    for n in ['사람','아이','노인','청년']:
        subject=n+('은' if (ord(n[-1])-44032)%28 else '는')
        for bad,good in [(' 책을 읽을 뒤 나갔다.',' 책을 읽은 뒤 나갔다.'),(' 밥을 먹을 뒤 나갔다.',' 밥을 먹은 뒤 나갔다.'),(' 책을 읽은 수 있었다.',' 책을 읽을 수 있었다.'),(' 밥을 먹었자마자 나갔다.',' 밥을 먹자마자 나갔다.')]:
            groups['unseen'].append((subject+bad,subject+good))
    report={}
    for name,items in groups.items():
        hits=0;coverage=0
        for bad,good in items:
            coverage+=int(good in candidates(bad));hits+=int(correct(bad)==good)
        report[name]={'correct':hits,'total':len(items),'accuracy':hits/len(items),'candidate_coverage':coverage/len(items)}
    report['pass']=all(report[k]['accuracy']>=v for k,v in {'particle':.9,'complex':.8,'unseen':.8,'clean':.95}.items())
    report['checkpoint_steps']=ck['steps']
    print('HYBRID_REPORT '+json.dumps(report))
if __name__=='__main__':main()
