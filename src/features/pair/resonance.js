// A playful reading of the two hands, not a measure of the people.
// Elements in deck order: fire, water, air, earth.
const majors = [2,2,1,3,0,3,2,1,0,3,0,2,1,1,0,3,0,2,1,0,0,3];
const element = id => id < 22 ? majors[id] : Math.floor((id-22)/14);
export const axes = [
  ['情感共鸣|Emotion',25,'潮汐知音|Kindred tides','你们的牌在感受上彼此呼应。一个小小的回应，或许就足以让对方安心。|Your cards echo each other emotionally. A small response may go a long way.','我做过的哪件小事，让你觉得自己被懂得了？|When did a small gesture make you feel understood?'],
  ['精神契合|Outlook',25,'同梦旅人|Fellow dreamers','你们的牌像是在望向同一个远方。说说那幅画面里，各自最舍不得删掉的细节。|Your cards look toward a shared horizon. Which detail of that future would each of you keep?','如果可以一起度过完全自由的一天，你会怎么安排？|How would you spend a completely free day together?'],
  ['沟通默契|Dialogue',20,'风中和弦|Wind chimes','一张牌递出话头，另一张接住了它。那些还没说完的半句话，也值得留点时间。|One card opens a conversation, the other picks it up. Give the unfinished sentences a little time.','你最想听我再说一遍的，是哪句话？|What would you love to hear me say again?'],
  ['相处节奏|Rhythm',15,'月下双舞|Moonlit dancers','牌面里最动人的地方是步调。能一起向前，也能自在地停一停。|These cards find a rhythm in moving forward and pausing together.','我们一起做什么时，最容易忘记时间？|When do we lose track of time together?'],
  ['成长潜力|Growth',15,'并蒂初光|Twin blooms','两组牌各有自己的颜色，放在一起，像给彼此打开了一扇新窗。|Each hand has its own color. Together they open a new window.','认识对方之后，你开始喜欢什么新事物了？|What have you grown to like since we met?']
];
// Symbolic emphasis by suit, then a modifier for each rank.
const tones = [[2,3,3,5,5],[5,4,2,2,3],[2,5,5,4,3],[3,2,2,1,4]];
const ranks = [[1,4],[2,0],[0,2],[3,1],[4,2],[0,3],[1,3],[3,2],[1,4],[4,0],[1,2],[3,4],[0,1],[2,3]];
function profile(p) {
  const el=element(p.id);
  const keys=p.id<22 ? [[4,3],[2,4],[1,0],[0,4],[3,2],[1,2],[0,2],[3,4],[0,3],[1,3],[4,3],[1,2],[1,0],[4,1],[3,0],[0,1],[4,2],[4,1],[0,1],[0,4],[2,4],[4,3]][p.id] : ranks[(p.id-22)%14];
  return tones[el].map((v,i)=>v+(keys.includes(i)?1:0)-(p.rev?1:0));
}
// Centre each dimension on the same baseline. Means and spreads below
// are rounded over all 156 × 156 ordered card/orientation combinations.
const centres=[70,74,70,69,85];
const spreads=[8.5,8.6,8.7,12.1,5.9];
export function resonance({a,b}) {
  const pairs=a.map((p,i)=>{
    const q=b[i], x=profile(p),y=profile(q);
    const affinity=element(p.id)===element(q.id)?5:Math.abs(element(p.id)-element(q.id))===2?4:0;
    return x.map((v,k)=>{
      const gap=Math.abs(v-y[k]);
      const contrast=k===4 ? Math.min(3,gap)*2 : -gap*5;
      const raw=Math.min(100,57+3*(v+y[k])+contrast+affinity+(p.id===q.id?6:0)+(p.rev===q.rev?3:0));
      return Math.min(100,75+10*(raw-centres[k])/spreads[k]);
    });
  });
  const values=axes.map((_,k)=>Math.round(pairs.reduce((n,row)=>n+row[k],0)/pairs.length));
  const total=Math.round(values.reduce((s,v,k)=>s+v*axes[k][1],0)/100);
  const peak=values.indexOf(Math.max(...values));
  return {values,total,peak,theme:axes[peak]};
}
export function polygon(values,radius=62){
  return values.map((v,i)=>{
    const angle=Math.PI*2*i/5, r=v*radius/100;
    return [100+Math.sin(angle)*r,100-Math.cos(angle)*r];
  });
}
