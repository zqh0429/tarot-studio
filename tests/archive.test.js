import test from 'node:test';
import assert from 'node:assert/strict';
import { allTimeAlbum, groupReadings, topicStats, monthGrid, addToAlbum, monthlyAlbum, albumOrder, albumLayout } from '../src/features/archive-data.js';

const date='2026-12-24';
const row={id:'first',topic:2,date:date+'T13:00:00',picks:[{id:2,rev:false},{id:7,rev:true},{id:5,rev:false}]};
test('one spread is one session and saving it does not add another draw',()=>{
  const saved={...row,drawDay:date};
  const old={...row,id:'old'};
  const days=groupReadings([saved,saved,old,{...old,id:'book',type:'answer'}],{[date]:2});
  assert.equal(days.get(date).total,3);
  assert.equal(days.get(date).saved.length,2);
  assert.equal(groupReadings([],{[date]:2}).get(date).total,2);
});
test('topics separate sessions, card frequencies, reversals and unoriented cards',()=>{
  const stats=topicStats([row,{...row,picks:[{id:2,rev:false},{id:2,rev:true}]},{topic:0,picks:[{id:0,rev:null}]}]);
  assert.equal(stats[2].sessions,2);
  assert.deepEqual(stats[2].counts,[3,2,0]);
  assert.equal(stats[2].cards.get('2-0').n,2);
  assert.deepEqual(stats[0].counts,[0,0,1]);
  assert.equal(stats[4].sessions,0);
});
test('calendar handles leap days, year boundaries and empty journals',()=>{
  assert.equal(monthGrid(2024,1).dates.length,29);
  assert.equal(monthGrid(2026,12).dates[0],'2027-01-01');
  assert.equal(groupReadings([],{}).size,0);
});

test('monthly collection combines daily, unsaved and journal draws in first appearance order',()=>{
  const dates=monthGrid(2026,11).dates;
  const daily={[date]:{id:2,rev:true},'2026-11-24':{id:1}};
  const first={};
  addToAlbum(first,date,Date.parse(date+'T14:00:00'),[{id:2},{id:0}]);
  const byDay=groupReadings([row],{});
  const album=monthlyAlbum(dates,daily,byDay,first);
  const ordered=albumOrder(album,'first');
  assert.equal(ordered.length,78);
  assert.deepEqual(ordered.filter(c=>c.first).map(c=>c.id),[2,7,5,0]);
  assert.equal(ordered[4].id,1);
  assert.deepEqual(albumOrder(ordered,'deck').map(c=>c.id),Array.from({length:78},(_,i)=>i));
  assert.equal(monthlyAlbum(monthGrid(2026,10).dates,daily,byDay,{}).filter(c=>c.first).length,1);
});
test('daily cards with timestamps follow earlier spreads, and repeat appearances keep their date',()=>{
  const first={};
  addToAlbum(first,date,10,[{id:12},{id:3}]);
  addToAlbum(first,date,20,[{id:0}]);
  addToAlbum(first,'2026-12-25',30,[{id:12}]);
  const album=monthlyAlbum([date],{[date]:{id:0}},new Map(),first);
  assert.deepEqual(albumOrder(album,'first').slice(0,3).map(c=>c.id),[12,3,0]);
  assert.equal(first[12].day,date);
});

test('album pages fit a phone or desktop and retain the current card after rotation',()=>{
  for(const [width,height] of [[271,297],[337,516],[774,454],[763,214]]){
    const {size,cols,rows,gap,cardWidth,page}=albumLayout(width,height,71);
    assert.ok(size<=12 && size>=6);
    assert.ok(cardWidth*cols+gap*(cols-1)<=width);
    assert.ok((cardWidth*31/18+48)*rows+gap*(rows-1)<=height);
    assert.ok(page*size<=71 && (page+1)*size>71);
    const ids=Array.from({length:78},(_,i)=>i);
    const pages=Array.from({length:Math.ceil(ids.length/size)},(_,i)=>ids.slice(i*size,(i+1)*size));
    assert.deepEqual(pages.flat(),ids);
  }
});

test('all-time collection includes legacy journals, daily cards and earlier monthly unlocks',()=>{
  const days=groupReadings([row],{});
  const album=allTimeAlbum({[date]:{id:17}},days,[{month:'2026-09',stored:{7:{day:'2026-09-02'},18:{}}}]);
  assert.deepEqual(album.filter(c=>c.first).map(c=>c.id),[2,5,7,17,18]);
  assert.equal(album[7].first.day,'2026-09-02');
});
