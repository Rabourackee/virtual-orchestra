(async()=>{const {S}=R,FP=60,W=[[26,30.2],[60,62.5],[157,158],[217.4,218.6]],o=[];
for(const v of [0,1,2,3,4]){globalThis.TV=v;const r=[];let n=0;
for(const p of S.players){if(!/violin|viola/.test(p.section)||(p.no>4&&p.no%3))continue;for(const[a,z]of W){let pv=null,pd=null;for(let k=0;k<=(z-a)*FP;k++){const t=a+k/FP;p.update(t,k?1/FP:1,S.world(t));const c=p.body.P.hand_l.clone();if(pv&&k>25){const d=c.clone().sub(pv);if(pd){const j=d.clone().sub(pd).length()*1000;if(j>35)n++;r.push([j,p.section+p.no+'@'+t.toFixed(2)])}pd=d}pv=c}}}
r.sort((x,y)=>y[0]-x[0]);o.push('方案'+v+' 大于35毫米 '+n+' 次；'+r.slice(0,5).map(x=>x[0].toFixed(0)+' '+x[1]).join('，'))}return o.join('\n')})()
