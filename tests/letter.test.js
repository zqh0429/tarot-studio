import test from 'node:test';
import assert from 'node:assert/strict';
import { placeWords } from '../src/features/letter/constellation.js';
import { starWords, summarize } from '../src/features/letter/data.js';
import { groupReadings } from '../src/features/archive-data.js';
import worker from '../worker.js';

const day='2026-12-26';
const one={id:'same',topic:2,question:'面试 面试',plan:'one',picks:[{id:17,rev:true}],drawDay:day};
test('keyword weights count questions, not repeats within one entry',()=>{
  const words=starWords([one,{question:'工作 面试'},{question:'工作 什么时候'}]);
  assert.deepEqual(words.find(w=>w.text==='面试').indices,[0,1]);
  assert.ok(!words.some(w=>w.text==='什么时候'));
  assert.deepEqual(starWords([{question:''}]),[]);
});
test('daily stats deduplicate manual saves and count orientation, suits and blanks',()=>{
  const rows=groupReadings([one,one,{...one,id:'next',question:'',plan:'three',picks:[{id:22,rev:false},{id:36,rev:null},{id:77,rev:true}]}],{[day]:4}).get(day);
  assert.equal(rows.total,4);
  const s=summarize(rows.saved,{id:17,rev:false});
  assert.deepEqual([s.questions,s.count,s.up,s.down],[1,5,2,2]);
  assert.deepEqual(s.suits,[2,1,1,0,1]);
  assert.deepEqual(s.repeats,[[17,2]]);
});
const data={lang:'zh',questions:['面试'],cards:['星星'],sky:[],notes:[]};
function send(body,env={}){
  return worker.fetch(new Request('https://example.org/api/daily-report',{
    method:'POST',headers:{Origin:'https://example.org','Content-Type':'application/json'},body:JSON.stringify(body)
  }),{WOCHOVY_API_KEY:'test',READING_LIMIT:{limit:async()=>({success:true})},...env});
}
test('letters reject raw profiles, empty or oversized input and respect reading access',async t=>{
  const spy=t.mock.method(globalThis,'fetch',()=>{throw Error()});
  assert.equal((await send(data,{READING_ACCESS_CODE:'secret'})).status,403);
  for(const body of [{birthDate:day},{notes:[{private:true}]},{cards:[],questions:[]},{questions:['x'.repeat(400)]}]){
    assert.equal((await send({...data,...body})).status,400);
  }
  assert.equal(spy.mock.callCount(),0);
});
test('letters keep input separate from instructions, return only the letter and never cache externally',async t=>{
  const letter={paragraphs:['看见了你写下的面试。','你可以有自己的节奏。'],closing:'祝好。'};
  let payload;
  t.mock.method(globalThis,'fetch',async (_,opts)=>{
    payload=JSON.parse(opts.body);
    return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({...letter,extra:42})}}]});
  });
  const res=await send(data);
  assert.equal(res.status,200);
  assert.equal(res.headers.get('cache-control'),'no-store');
  assert.deepEqual(await res.json(),letter);
  assert.deepEqual(JSON.parse(payload.messages[1].content),data);
});

test('old voice preferences are optional and do not steer letters',async t=>{
  const spy=t.mock.method(globalThis,'fetch',async (_,opts)=>{
    const msg=JSON.parse(opts.body).messages;
    assert.deepEqual(JSON.parse(msg[1].content),data);
    assert.ok(!msg[0].content.includes('Tone:'));
    return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({paragraphs:['一','二'],closing:'好梦'})}}]});
  });
  assert.equal((await send({...data,tone:'clear'})).status,200);
  assert.equal(spy.mock.callCount(),1);
});

test('all letter labels keep their complete text and occupy separate grid cells',()=>{
  const labels=['自我批判','指引','觉察','选择','平衡优先事项','成长','不切实际的期待','avoidance of responsibility','工作'];
  for(let n=0;n<=labels.length;n++){
    const input=labels.slice(0,n).map((text,i)=>({text,indices:i?[1]:[0,1]}));
    const placed=placeWords(input);
    assert.deepEqual(placed.map(w=>w.text),labels.slice(0,n));
    const occupied=new Set();
    for(const {row,start,end,size} of placed){
      assert.ok(row>=1 && row<=5 && start>=1 && end<=21 && start<end);
      assert.ok(Number.isFinite(size) && size>0);
      for(let col=start;col<end;col++){
        const cell=row+','+col;
        assert.ok(!occupied.has(cell),cell);
        occupied.add(cell);
      }
    }
    if(n)assert.ok((placed[0].end-placed[0].start)*5>4*placed[0].size);
  }
});
