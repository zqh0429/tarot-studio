import test from 'node:test';
import assert from 'node:assert/strict';
import { groupReadings, topicStats, monthGrid } from '../src/features/archive-data.js';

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
