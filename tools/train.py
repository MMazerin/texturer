"""Train two small local patch regressors using only procedural images."""
import torch as t
import torch.nn.functional as F
import json
from pathlib import Path
t.manual_seed(44)
t.set_num_threads(3)
device = 'cuda' if t.cuda.is_available() else 'cpu'
def field(k,b):
    return F.interpolate(t.rand(b,1,k,k,device=device),size=64,mode='bicubic',align_corners=False)
def batch(mode,b=24):
    coarse=field(5,b)
    detail=field(21,b)
    h=(.46*detail+.32*field(10,b)+.22*field(32,b)).clamp(0,1)
    albedo=(.54*coarse+.24*(field(9,b)>.5).float()+.22*h).clamp(0,1)
    if mode=='surface':
        shade=(field(3,b)-.5)*.8
        gloss=t.relu(field(4,b)-.8)*1.6
        obs=(albedo+shade+gloss+.35*(h-.5)).clamp(0,1)
        goal=t.cat((albedo-obs,h-.5),1)
    else:
        truth=(.6*albedo+.4*h)
        obs=F.interpolate(F.avg_pool2d(truth,2),scale_factor=2,mode='bilinear',align_corners=False)
        goal=truth-obs
    def blur(k):
        return F.avg_pool2d(obs,k,1,k//2,count_include_pad=False)
    feats=t.cat([obs,blur(3),blur(9),blur(21),obs.mean((2,3),keepdim=True).expand_as(obs)]+[obs.roll(k,d) for d in (3,2) for k in (1,-1)],1)
    def sample(x):return x[:,:,3:-3:2,3:-3:2].permute(0,2,3,1).reshape(-1,x.shape[1])
    return sample(feats),sample(goal)
weights={}
for mode in ('surface','detail'):
    model=t.nn.Sequential(t.nn.Linear(9,20),t.nn.ReLU(),t.nn.Linear(20,2 if mode=='surface' else 1)).to(device)
    opt=t.optim.Adam(model.parameters(),lr=.004)
    for i in range(1200):
        x,y=batch(mode)
        loss=F.mse_loss(model(x),y)
        opt.zero_grad()
        loss.backward()
        opt.step()
    with t.no_grad():
        x,y=batch(mode,96)
        print(device,mode,'baseline MSE',y.square().mean(0).tolist(),'model MSE',(model(x)-y).square().mean(0).tolist(),flush=True)
    weights[mode]=[v.detach().cpu().flatten().tolist() for v in model.parameters()]
Path(__file__).resolve().parents[1].joinpath("src/weights.json").write_text(json.dumps(weights))
