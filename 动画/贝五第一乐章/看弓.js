(async()=>{const {S}=R,o=[];const p=S.players.find(p=>p.section==='violin2'&&p.no===1);let q=null;
o.push('音 '+p.ev.filter(e=>e.t>24&&e.t<26.2).map(e=>Object.entries(e).filter(([k,v])=>typeof v!=='object').map(([k,v])=>k+(typeof v==='number'?+v.toFixed(3):v)).join(',')).join('\n音 '));
for(let k=0;k<=120;k++){const t=24+k/60;p.update(t,k?1/60:1,S.world(t));const c=p.body.P.hand_r.clone();if(q&&t>24.7&&t<25.3)o.push('弓 '+t.toFixed(3)+' 速'+(c.distanceTo(q)*60).toFixed(2)+' 手'+c.toArray().map(x=>(x*1000).toFixed(0)));q=c}return o.join('\n')})()
