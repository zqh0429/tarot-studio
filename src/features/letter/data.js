// Use document frequency: repeating a word in one question counts only once.
const stop=new Set(('什么时候 能不能 会不会 是什么 怎么办 可以吗 为什么 什么 怎么 怎么样 如何 为什么 是不是 有没有 能不能 可不可以 可以 应该 觉得 需要 适合 值得 知道 一个 一些 事情 还是 这样 自己 最近 我们 你们 他们 今天 现在 这个 那个 哪些 能够 时候 真的 有没有 想要 比较 可能 一直 是否 怎样 怎样才能 到底 让我 我要 我想 有点 感觉 还有 会不会 喜欢吗 下去 一下 这样 doing the is are am my me to in can could would and will have for what how should why do with does this about that when of an it on be so he she you i we a').split(' '));
export function starWords(rows){
  const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('zh',{granularity:'word'}):null;
  const words=new Map();
  for(const [i,row] of rows.entries()){
    const q=(row.question||'').trim().toLowerCase();
    const parts=segmenter?[...segmenter.segment(q)].filter(x=>x.isWordLike).map(x=>x.segment):
      q.match(/[a-z]+|[\u3400-\u9fff]{2,4}/g)||[];
    for(const text of new Set(parts)){
      if(stop.has(text)||text.length<2||text.length>14||/\d/.test(text))continue;
      if(!words.has(text))words.set(text,{text,indices:[]});
      words.get(text).indices.push(i);
    }
  }
  return [...words.values()].sort((a,b)=>b.indices.length-a.indices.length).slice(0,9);
}

export function summarize(rows,daily){
  const topics=[0,0,0,0,0],suits=[0,0,0,0,0],plans=new Map(),counts=new Map();
  let questions=0,up=0,down=0;
  for(const row of rows){
    topics[row.topic]++;
    if(row.question?.trim())questions++;
    plans.set(row.plan,(plans.get(row.plan)||0)+1);
  }
  const picks=rows.flatMap(r=>r.picks).concat(daily?[daily]:[]);
  for(const p of picks){
    suits[p.id<22?0:1+Math.floor((p.id-22)/14)]++;
    counts.set(p.id,(counts.get(p.id)||0)+1);
    if(p.rev===true)down++;else if(p.rev===false)up++;
  }
  return {questions,topics,plans,suits,up,down,count:picks.length,
    repeats:[...counts].filter(([,n])=>n>1).sort((a,b)=>b[1]-a[1])};
}
