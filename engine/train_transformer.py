import argparse, json, pathlib, re, random
import torch
from torch import nn
class Model(nn.Module):
    def __init__(self,n,ctx=128):
        super().__init__()
        self.ctx=ctx
        self.token=nn.Embedding(n,128)
        self.pos=nn.Embedding(ctx,128)
        self.layers=nn.TransformerEncoder(nn.TransformerEncoderLayer(128,4,256,batch_first=True,dropout=0.1),3)
        self.out=nn.Linear(128,n)
    def forward(self,x):
        t=x.shape[1]
        h=self.token(x)+self.pos(torch.arange(t,device=x.device))
        mask=torch.ones(t,t,device=x.device,dtype=torch.bool).triu(1)
        return self.out(self.layers(h,mask=mask))
def main():
    p=argparse.ArgumentParser()
    p.add_argument('--corpus',required=True)
    p.add_argument('--steps',type=int,default=500)
    p.add_argument('--resume')
    p.add_argument('--output',default='transformer.pt')
    a=p.parse_args()
    torch.manual_seed(42);random.seed(42);torch.set_num_threads(4)
    docs={}
    for f in pathlib.Path(a.corpus).rglob('*ORIGINAL_MANUSCRIPT.md'):
        m=re.search(r'SC(\d+)_R(\d+)',str(f))
        if not m:continue
        ep,rev=map(int,m.groups())
        if ep not in docs or rev>docs[ep][0]:docs[ep]=(rev,f.read_text(encoding='utf8'))
    train='\n\n'.join(v[1] for k,v in sorted(docs.items()) if k not in (587,588))
    val='\n\n'.join(v[1] for k,v in sorted(docs.items()) if k in (587,588))
    if len(train)<10000 or len(val)<256:raise ValueError('Insufficient independent corpus')
    vocab=['<UNK>']+sorted(set(train));lookup={c:i for i,c in enumerate(vocab)}
    encode=lambda s:torch.tensor([lookup.get(c,0) for c in s],dtype=torch.long)
    tr,va=encode(train),encode(val)
    ctx=256
    model=Model(len(vocab),ctx);opt=torch.optim.AdamW(model.parameters(),lr=0.0006)
    def batch(data,generator=None):
        starts=torch.randint(len(data)-ctx,(8,),generator=generator)
        return torch.stack([data[i:i+ctx] for i in starts]),torch.stack([data[i+1:i+ctx+1] for i in starts])
    def loss(data,generator=None):
        x,y=batch(data,generator);return nn.functional.cross_entropy(model(x).flatten(0,1),y.flatten())
    def evaluate():
        model.eval()
        g=torch.Generator().manual_seed(917)
        with torch.no_grad():v=sum(loss(va,g).item() for _ in range(24))/24
        model.train();return v
    previous_steps=0
    if a.resume:
        checkpoint=torch.load(a.resume,map_location='cpu',weights_only=True)
        if checkpoint['vocab']!=vocab or checkpoint['context'] not in (128,ctx):raise ValueError('Checkpoint vocabulary mismatch')
        weights=checkpoint['weights']
        if checkpoint['context']!=ctx:
            pos=model.pos.weight.detach().clone()
            pos[:checkpoint['context']]=weights['pos.weight']
            weights['pos.weight']=pos
        model.load_state_dict(weights)
        if 'optimizer' in checkpoint and checkpoint['context']==ctx:opt.load_state_dict(checkpoint['optimizer'])
        previous_steps=checkpoint.get('steps',500)
    torch.manual_seed(42+previous_steps)
    # Minimal pairs with matched lengths where possible; separate lexical and construction tests.
    def pairs(names,objects,heldout=False):
        out=[]
        for n in names:
            subject=n+('은' if (ord(n[-1])-44032)%28 else '는')
            for o in objects:
                obj=o+('을' if (ord(o[-1])-44032)%28 else '를')
                templates=[
                    ('어제 '+subject+' '+obj+' 확인했다.','어제 '+subject+' '+obj+' 확인한다.'),
                    (subject+' '+obj+' 확인한 뒤 돌아갔다.',subject+' '+obj+' 확인할 뒤 돌아갔다.'),
                    (subject+' '+obj+' 확인하지 못했다.',subject+' '+obj+' 확인하지 했다.'),
                    (subject+' '+obj+' 확인하면서 기록했다.',subject+' '+obj+' 확인하므로서 기록했다.'),
                    (subject+' '+obj+' 확인할 수 있었다.',subject+' '+obj+' 확인한 수 있었다.'),
                    (subject+' '+obj+' 확인했기 때문에 안심했다.',subject+' '+obj+' 확인했는 때문에 안심했다.')]
                if heldout:
                    templates += [(subject+' '+obj+' 확인하자마자 나갔다.',subject+' '+obj+' 확인했자마자 나갔다.'),(subject+' '+obj+' 확인하기 전에 전화했다.',subject+' '+obj+' 확인하는 전에 전화했다.')]
                out.extend(templates[1:])
        return [(a,b) for a,b in out if all(ch in lookup for ch in a+b)]
    gp=pairs(['경찰','형사','생도','동료','과장','교관','선배','후배','직원','학생'],['서류','가방','문','책','시계','사진','기록','신문','열쇠','수첩'])
    gv=pairs(['친구','부하','서장','기자'],['우산','지도','차량','보고서','창문','명단','카메라','지갑'],True)
    assert gp and gv and not set(gp)&set(gv)
    def sentence_score(s):
        x=encode(s).unsqueeze(0)
        return -nn.functional.cross_entropy(model(x[:,:-1]).flatten(0,1),x[:,1:].flatten())
    def correction_prefix(b):return '교정: '+b+'\n정답: '
    def correction_loss(g,b):
        prefix=correction_prefix(b)
        x=encode(prefix+g).unsqueeze(0)
        logits=model(x[:,:-1])[:,len(prefix)-1:,:]
        return nn.functional.cross_entropy(logits.flatten(0,1),x[:,len(prefix):].flatten())
    def grammar_eval():
        model.eval()
        with torch.no_grad():
            correct=sum(float(sentence_score(a)>sentence_score(b)) for a,b in gv)
            exact=0
            for good,bad in gv[:64]:
                prefix=correction_prefix(bad)
                x=encode(prefix).unsqueeze(0)
                for _ in range(len(good)+8):
                    logits=model(x[:,-ctx:])[:,-1,:];logits[:,0]=-float('inf')
                    token=logits.argmax(-1,keepdim=True)
                    x=torch.cat([x,token],dim=1)
                    if vocab[token.item()] in ('.','\n'):break
                exact+=int(''.join(vocab[i] for i in x[0,len(prefix):].tolist())==good)
        model.train()
        return correct/len(gv),exact/min(64,len(gv))
    grammar_before,correction_before=grammar_eval()
    rng=random.Random(28000)
    for group in opt.param_groups:group['lr']=0.0002
    before=evaluate()
    for step in range(a.steps):
        opt.zero_grad();l=loss(tr)
        if step%2==0:
            good,bad=rng.choice(gp)
            gs,bs=sentence_score(good),sentence_score(bad)
            l=l+0.5*(-gs+nn.functional.softplus(bs-gs+0.1))+0.75*correction_loss(good,bad)
        l.backward();torch.nn.utils.clip_grad_norm_(model.parameters(),1);opt.step()
        if (step+1)%100==0:print('TRAIN_PROGRESS '+json.dumps({'step':step+1,'total':a.steps,'loss':l.item()}),flush=True)
    after=evaluate();grammar_after,correction_after=grammar_eval();model.eval()
    x=encode('나즈나는').unsqueeze(0)
    with torch.no_grad():
        for _ in range(512):
            logits=model(x[:,-ctx:])[:,-1,:];logits[:,0]=-float('inf')
            x=torch.cat([x,torch.multinomial(torch.softmax(logits/0.8,dim=-1),1)],dim=1)
    sample=''.join(vocab[i] for i in x[0].tolist())
    torch.save({'weights':model.state_dict(),'vocab':vocab,'context':ctx,'optimizer':opt.state_dict(),'steps':previous_steps+a.steps},a.output)
    print('TRANSFORMER_REPORT '+json.dumps({'documents':len(docs),'training_chars':len(train),'heldout_chars':len(val),'parameters':sum(p.numel() for p in model.parameters()),'steps':a.steps,'cumulative_steps':previous_steps+a.steps,'validation_before':before,'validation_after':after,'context':ctx,'grammar_train_pairs':len(gp),'grammar_test_pairs':len(gv),'grammar_before':grammar_before,'grammar_after':grammar_after,'correction_before':correction_before,'correction_after':correction_after,'correction_test_count':min(64,len(gv)),'grammar_pass':grammar_after>=0.85 and correction_after>=0.8 and after<=before*1.05,'sample':sample,'semantic':'UNVERIFIED'},ensure_ascii=False))
if __name__=='__main__':main()
