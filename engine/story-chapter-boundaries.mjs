export function partitionStoryScenes(scenes,{count=11}={}){
 if(!Number.isInteger(count)||count<1||count>100||!Array.isArray(scenes))throw Error('INVALID_PARTITION');
 if(scenes.length<count)return {parts:[],boundaries:[],status:'INSUFFICIENT_SCENES'};
 const n=scenes.length,target=n/count;
 const boundary=i=>{
  const a=scenes[i-1].event,b=scenes[i].event;
  const causal=(b.causes??[]).includes(a.id);
  return (a.actor!==b.actor?3:0)+(a.type==='move'?3:0)-(causal?6:0);
 };
 const dp=Array.from({length:count+1},()=>Array(n+1).fill(-Infinity));
 const prev=Array.from({length:count+1},()=>Array(n+1).fill(-1));
 dp[0][0]=0;
 for(let k=1;k<=count;k++)for(let end=k;end<=n-(count-k);end++)for(let start=k-1;start<end;start++){
  if(!Number.isFinite(dp[k-1][start]))continue;
  const score=dp[k-1][start]-(end-start-target)**2+(start?boundary(start):0);
  if(score>dp[k][end]){dp[k][end]=score;prev[k][end]=start;}
 }
 const parts=[],boundaries=[];let end=n;
 for(let k=count;k>0;k--){const start=prev[k][end];parts.unshift(scenes.slice(start,end));if(start)boundaries.unshift(start);end=start;}
 return {parts,boundaries,status:'PARTITIONED',score:dp[count][n],semantic:'UNVERIFIED'};
}
