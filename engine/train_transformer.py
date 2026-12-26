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
    before=evaluate()
    for step in range(a.steps):
        opt.zero_grad();l=loss(tr);l.backward();torch.nn.utils.clip_grad_norm_(model.parameters(),1);opt.step()
        if (step+1)%100==0:print('TRAIN_PROGRESS '+json.dumps({'step':step+1,'total':a.steps,'loss':l.item()}),flush=True)
    after=evaluate();model.eval()
    x=encode('나즈나는').unsqueeze(0)
    with torch.no_grad():
        for _ in range(512):
            logits=model(x[:,-ctx:])[:,-1,:];logits[:,0]=-float('inf')
            x=torch.cat([x,torch.multinomial(torch.softmax(logits/0.8,dim=-1),1)],dim=1)
    sample=''.join(vocab[i] for i in x[0].tolist())
    torch.save({'weights':model.state_dict(),'vocab':vocab,'context':ctx,'optimizer':opt.state_dict(),'steps':previous_steps+a.steps},a.output)
    print('TRANSFORMER_REPORT '+json.dumps({'documents':len(docs),'training_chars':len(train),'heldout_chars':len(val),'parameters':sum(p.numel() for p in model.parameters()),'steps':a.steps,'cumulative_steps':previous_steps+a.steps,'validation_before':before,'validation_after':after,'context':ctx,'sample':sample,'semantic':'UNVERIFIED'},ensure_ascii=False))
if __name__=='__main__':main()
