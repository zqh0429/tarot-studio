export function dateKey(d = new Date()) {
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
}
export function monthGrid(year, month) {
  const start = new Date(year, month, 1, 12);
  const count = new Date(year, month+1, 0).getDate();
  return { offset:(start.getDay()+6)%7, dates:Array.from({length:count},(_,i)=>dateKey(new Date(year,month,i+1,12))) };
}

// Older entries predate the counter. New entries already contribute at reveal.
export function groupReadings(journal, counts) {
  const byDay = new Map(), seen = new Set();
  function bucket(key) {
    if (!byDay.has(key)) byDay.set(key, {saved:[], total:0, counted:0});
    return byDay.get(key);
  }
  for (const [key,n] of Object.entries(counts || {})) {
    if (Number.isSafeInteger(n) && n>0) bucket(key).total=n;
  }
  for (const r of Array.isArray(journal)?journal:[]) {
    if (!r || r.type==='answer' || !Array.isArray(r.picks) || !r.picks.length ||
        !Number.isInteger(r.topic) || r.topic<0 || r.topic>=5 ||
        !r.picks.every(p=>Number.isInteger(p?.id) && p.id>=0 && p.id<78)) continue;
    const key = r.drawDay || dateKey(new Date(r.date));
    if (!/^\d{4}-\d\d-\d\d$/.test(key) || (r.id && seen.has(r.id))) continue;
    if (r.id) seen.add(r.id);
    const day=bucket(key);
    day.saved.push(r);
    if(r.drawDay) day.counted++;
  }
  for (const day of byDay.values()) {
    day.total=Math.max(day.total,day.counted)+day.saved.length-day.counted;
  }
  return byDay;
}

export function topicStats(rows) {
  const groups=Array.from({length:5},()=>({sessions:0,counts:[0,0,0],cards:new Map()}));
  for(const row of rows) {
    const group=groups[row.topic];
    group.sessions++;
    for(const pick of row.picks) {
      const side=pick.rev==null?2:Number(pick.rev);
      group.counts[side]++;
      const key=pick.id+'-'+side;
      if(!group.cards.has(key))group.cards.set(key,{...pick,n:0});
      group.cards.get(key).n++;
    }
  }
  return groups;
}

// Keep only the first appearance of each card, including its position in a spread.
export function addToAlbum(first, day, time, picks) {
  picks.forEach(({id},index)=>{
    if(!Number.isInteger(id)||id<0||id>=78)return;
    const entry={day,time,index};
    if(!first[id] || compareFirst(entry,first[id])<0) first[id]=entry;
  });
}
function compareFirst(a,b) {
  return a.day.localeCompare(b.day)||a.time-b.time||a.index-b.index;
}
export function monthlyAlbum(dates, daily, byDay, stored) {
  const first={...stored};
  for(const day of dates){
    const card=daily[day];
    // Legacy daily cards have no time. Place them first on their date.
    if(card && (!first[card.id] || first[card.id].day>day)) addToAlbum(first,day,0,[card]);
    for(const row of byDay.get(day)?.saved||[]){
      addToAlbum(first,day,Date.parse(row.date)||0,row.picks);
    }
  }
  return Array.from({length:78},(_,id)=>({id,first:first[id]}));
}
export function albumOrder(album,order) {
  return [...album].sort((a,b)=>{
    if(order==='deck')return a.id-b.id;
    if(a.first && b.first)return compareFirst(a.first,b.first)||a.id-b.id;
    return Number(!!b.first)-Number(!!a.first)||a.id-b.id;
  });
}

// Preserve the first visible card when a phone rotates or the viewport changes.
export function albumLayout(width,height,firstIndex=0) {
  const cols=width>=650?6:width>=460?5:width>=260?4:3;
  const rows=height>=495 && width<460?3:height>=285?2:1;
  const gap=width<460?10:16;
  const cardWidth=Math.min((width-gap*(cols-1))/cols,((height-gap*(rows-1))/rows-48)*.58);
  const size=cols*rows;
  return {cols,rows,gap,cardWidth:Math.max(28,Math.floor(cardWidth)),size,page:Math.floor(firstIndex/size)};
}

export function allTimeAlbum(daily, byDay, months=[]) {
  const map = new Map();
  const mark = (id, day) => {
    if (!Number.isInteger(id) || id < 0 || id >= 78) return;
    const prev = map.get(id);
    if (!prev) map.set(id, { id, first: { day: day || '', time: 0 }, count: 1 });
    else {
      prev.count++;
      if (day && (!prev.first.day || day < prev.first.day)) prev.first.day = day;
    }
  };
  for(const {month,stored} of months){
    for(const [id,info] of Object.entries(stored || {}))mark(Number(id),info?.day || month+'-01');
  }
  for (const [day, rec] of Object.entries(daily || {})) {
    if (rec) mark(rec.id, day);
  }
  if (byDay) {
    for (const [day, info] of byDay.entries()) {
      for (const reading of info.saved || []) {
        for (const p of reading.picks || []) mark(p.id, day);
      }
    }
  }
  return Array.from({ length: 78 }, (_, id) => map.get(id) || { id, first: null, count: 0 });
}
