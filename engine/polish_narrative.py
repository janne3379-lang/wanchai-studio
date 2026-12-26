import sys,json,torch
from train_transformer import Model
from grammar_hybrid import candidates
torch.set_num_threads(4)
ck=torch.load(sys.argv[1],map_location='cpu',weights_only=True)
vocab=ck['vocab'];lookup={c:i for i,c in enumerate(vocab)}
model=Model(len(vocab),ck['context']);model.load_state_dict(ck['weights']);model.eval()
@torch.no_grad()
def score(s):
    x=torch.tensor([[lookup.get(c,0) for c in s]])
    return -torch.nn.functional.cross_entropy(model(x[:,:-1]).flatten(0,1),x[:,1:].flatten()).item()
def polish(s):
    # No edits to dialogue, unknown tokens or long sentences. Only one-character particle edits.
    if any(c in s for c in '“”"') or len(s)<2 or len(s)>ck['context'] or any(c not in lookup for c in s):return s
    options=[c for c in candidates(s) if len(c)==len(s) and sum(a!=b for a,b in zip(c,s))<=1]
    return max(options,key=lambda c:score(c)+(0.15 if c==s else 0))
print(json.dumps([polish(s) for s in json.load(sys.stdin)],ensure_ascii=False))
