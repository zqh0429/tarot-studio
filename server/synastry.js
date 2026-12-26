import { lenses, needed, topicFor } from '../src/features/pair/themes.js';

const names={S:'太阳',L:'月亮',C:'水星',V:'金星',M:'火星',J:'木星',T:'土星',A:'上升'};
const aspects=[[0,'合'],[60,'六合'],[90,'刑'],[120,'拱'],[180,'冲']];

export function cleanPoints(raw,question) {
  if (!raw || typeof raw.approx!=='boolean' || !raw.points) return null;
  const points={};
  for(const k of needed(topicFor(question))){
    const v=raw.points[k];
    if(Number.isInteger(v)&&v>=0&&v<3600&&!(raw.approx&&'AL'.includes(k)))points[k]=v;
  }
  return Object.keys(points).length ? {points,approx:raw.approx} : null;
}

// Small, conservative cross-chart orbs. For unknown times allow for daily
// motion, omit unstable signs and never infer Moon, angles or houses.
export function synastry(question,host,guest){
  if(!host || !guest)return null;
  const [focus,...pairs]=lenses[topicFor(question)];
  const hits=[],fallback=[];
  const margin=(chart,k)=>chart.approx ? ({C:2,S:1,V:1,M:1,J:.3,T:.2}[k]??2) : 0;
  for(const [rank,pair] of pairs.entries()){
    for(const [i,j] of new Set([pair,pair[1]+pair[0]])){
      const x=host.points[i],y=guest.points[j];
      if(x==null||y==null)continue;
      const gap=Math.abs(x-y)/10,arc=Math.min(gap,360-gap);
      const a='A'+names[i], b='B'+names[j];
      const el=v=>'火土风水'[Math.floor(v/300)%4];
      fallback.push(a+'属'+el(x)+'、'+b+'属'+el(y)+'（仅元素）');
      for(const [deg,label] of aspects){
        const off=Math.abs(arc-deg);
        const orb=pair.includes('A')?3:deg===60?4:6;
        if(off+margin(host,i)+margin(guest,j)<=orb)
          hits.push({rank:rank+off/orb,note:a+label+b});
      }
    }
  }
  const notes=hits.sort((a,b)=>a.rank-b.rank).slice(0,2).map(h=>h.note);
  if(!notes.length && fallback.length)notes.push(fallback[0]);
  return notes.length?{focus,notes}:null;
}
