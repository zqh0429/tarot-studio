import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { PairRoom } from '../worker.js';
import { questions, spreads, positions } from '../src/features/pair/catalog.js';

const origin = 'https://example.org';
const form = {mode:'private',question:'needs',plan:'three',language:'zh',selected:[7,11,53]};
const limiter = {limit:async () => ({success:true})};
function platform() {
  const rooms = new Map();
  function get(name) {
    if (rooms.has(name)) return rooms.get(name);
    const db = new Map();
    const storage = {
      get:key => structuredClone(db.get(key)),
      put:(key,value) => {
        for (const [k,v] of Object.entries(typeof key === 'string' ? {[key]:value} : key)) db.set(k,structuredClone(v));
      },
      delete:keys => keys.forEach(k => db.delete(k)), deleteAll:() => db.clear(), setAlarm:() => {},
    };
    let queue = Promise.resolve();
    const room = new PairRoom({storage,blockConcurrencyWhile:fn => queue = queue.then(fn)},env);
    const stub = {fetch:(url,options) => room.fetch(new Request(url,options)),alarm:() => room.alarm()};
    rooms.set(name,stub);
    return stub;
  }
  const env = {PAIR_ROOMS:{get,idFromName:id => id},PAIR_LIMIT:limiter,READING_LIMIT:limiter,WOCHOVY_API_KEY:'test-only'};
  async function client() {
    let cookie = '';
    async function call(action,data={},expected=200,headers={}) {
      const request = new Request(`${origin}/api/pair/${action}`,{
        method:'POST',headers:{'Content-Type':'application/json',Origin:origin,Cookie:cookie,...headers},body:JSON.stringify(data),
      });
      const res = await worker.fetch(request,env);
      if (expected !== null) assert.equal(res.status,expected,action);
      assert.equal(res.headers.get('cache-control'),'no-store');
      const next = res.headers.get('Set-Cookie');
      if (next) {
        assert.match(next,/HttpOnly; SameSite=Lax; Path=\/api\/pair; .*Secure/);
        cookie = next.split(';')[0];
      }
      const body = await res.json();
      return expected === null ? {status:res.status,body} : body;
    }
    await call('session');
    return call;
  }
  return {client,env,get};
}

test('preset pairs require a registered host, validate every draw and preserve the host across devices',async () => {
  const {client} = platform(), a = await client(), b = await client();
  await a('create',form,403);
  await a('register',{},403,{Origin:'https://other.example.org'});
  const {code} = await a('register');
  for (const invalid of [{question:'custom'},{plan:'yn'},{selected:[3,3,5]},{selected:[0,3,78]},{plan:'triangle'}]) {
    await a('create',{...form,...invalid},400);
  }
  for (const [,plan] of Object.values(questions)) assert.ok(spreads.includes(plan));
  for (const plan of spreads) {
    const selected = plan === 'triangle' ? [6,13,20] : [...form.selected,72].slice(0,positions(plan).length);
    const {id,results} = await a('create',{...form,plan,selected});
    assert.deepEqual(results,[]);
    await a('join',{id,selected},403);
    const pair = (await b('join',{id,selected,plan:'yn',question:'override'})).results[0];
    for (const cards of [pair.a,pair.b]) {
      assert.equal(new Set(cards.map(c => c.id)).size,selected.length);
      assert.ok(cards.every(c => c.id < (plan === 'triangle' ? 22 : 78)));
    }
  }
  const device = await client();
  await device('login',{code:'bad'},403);
  const session = await device('login',{code});
  assert.equal(session.history.length,spreads.length);
  assert.equal(session.code,undefined);
  assert.equal((await device('room',{id:session.history[0].id})).owner,true);
  await device('logout');
  await device('create',form,403);
});

test('preview never consumes an exclusive link, concurrent confirmations only reveal to one guest',async () => {
  const {client} = platform(), [a,b,c] = await Promise.all([client(),client(),client()]);
  await a('register');
  const {id} = await a('create',form);
  const preview = await b('room',{id});
  assert.deepEqual(preview.results,[]);
  assert.equal(preview.closed,false);
  assert.equal(preview.a,undefined);
  assert.match((await a('poster',{id})).qr,/^data:image\/gif;base64,/);
  const join = {id,selected:form.selected};
  await b('join',{id,selected:[0]},400);
  const attempts = await Promise.all([
    b('join',join,null).then(res => ({guest:b,...res})),
    c('join',join,null).then(res => ({guest:c,...res})),
  ]);
  assert.deepEqual(attempts.map(item => item.status).sort((x,y) => x - y),[200,409]);
  const winner = attempts.find(item => item.status === 200);
  const loser = attempts.find(item => item.status === 409);
  assert.deepEqual((await a('room',{id})).results,winner.body.results);
  assert.deepEqual(await winner.guest('join',join),winner.body);
  assert.deepEqual((await loser.guest('room',{id})).results,[]);
  await a('cancel',{id},409);
});

test('open pairs stay isolated until guests share; upgrading a guest preserves their result',async () => {
  const {client} = platform(), a = await client(), b = await client(), c = await client();
  await a('register');
  const {id} = await a('create',{...form,mode:'open'});
  const join = {id,selected:form.selected};
  const one = (await b('join',join)).results[0], two = (await c('join',join)).results[0];
  assert.deepEqual(one.a,two.a);
  const host = await a('room',{id});
  assert.equal(host.count,2);
  assert.deepEqual(host.results,[]);
  const data = {id,result:one.id};
  await a('read',data,404);
  await c('share',data,404);
  await c('read',data,404);
  await c('finish',data,404);
  await b('register');
  const shared = await b('share',data);
  assert.deepEqual((await a('room',{id})).results,shared.results);
  assert.deepEqual((await c('room',{id})).results,[two]);
});

test('AI uses paired positions, releases a failed claim, deduplicates simultaneous requests and caches one answer',async t => {
  const {client,env} = platform(), a = await client(), b = await client();
  await a('register');
  const {id} = await a('create',form);
  const data = {id,result:(await b('join',{id,selected:form.selected})).results[0].id};
  env.READING_ACCESS_CODE = 'required';
  await b('read',data,403);
  delete env.READING_ACCESS_CODE;
  const started = Promise.withResolvers(), allow = Promise.withResolvers();
  let calls = 0;
  const spy = t.mock.method(globalThis,'fetch',async (_,options) => {
    calls++;
    const messages = JSON.parse(options.body).messages;
    const input = JSON.parse(messages[1].content);
    const content = {conclusion:'结论',overview:'概述',blind_spot:'盲点',advice:'建议',discussion:'问题',
      comparisons:input.cards.map(({position}) => ({position,comparison:'对照'}))};
    if (calls <= 2) content.comparisons.reverse();
    else { started.resolve(input); await allow.promise; }
    return Response.json({choices:[{message:{content:JSON.stringify(content)}}]});
  });
  await a('read',data,502);
  const result = b('read',data);
  const input = await started.promise;
  assert.equal(input.question,'我们各自最希望对方理解什么？');
  assert.ok(input.cards.every(row => row.A.card && row.B.card && row.position));
  assert.equal(JSON.stringify(input).includes(id),false);
  assert.equal((await a('read',data)).results[0].busy,true);
  allow.resolve();
  const reading = (await result).results[0].reading;
  assert.equal(reading.comparisons[0].position,'现状');
  assert.deepEqual((await a('read',data)).results[0].reading,reading);
  assert.equal(spy.mock.callCount(),3);
});

test('cancelled, expired and completed invitations have separate lifetimes',async t => {
  const {client,get} = platform(), a = await client(), b = await client();
  await a('register');
  const cancelled = await a('create',form);
  await b('cancel',{id:cancelled.id},409);
  await a('cancel',{id:cancelled.id});
  assert.deepEqual((await a('session')).history,[]);
  const {id} = await a('create',{...form,mode:'open'});
  const pending = await a('create',form);
  const {results} = await b('join',{id,selected:form.selected});
  const now = Date.now();
  const clock = t.mock.method(Date,'now',() => now+4*86400000);
  await b('room',{id:pending.id},404);
  await get('room:'+pending.id).alarm();
  assert.deepEqual((await a('session')).history.map(r => r.id),[id]);
  assert.deepEqual((await b('room',{id})).results,results);
  const other = await client();
  await other('join',{id,selected:form.selected},409);
  clock.mock.mockImplementation(() => now+8*86400000);
  await get('room:'+id).alarm();
  await b('room',{id},404);
});

test('solo invitations retain only the shared question and hand, sealed until the guest confirms', async () => {
  const {client} = platform(), a = await client(), b = await client(), other = await client();
  const picks = [{id:7,rev:true},{id:18,rev:false},{id:60,rev:true}];
  const question = '我 和 他 | 还能和好吗？';
  const data = {question,plan:'three',language:'zh',mode:'private',picks};
  for (const invalid of [{question:'我的事业发展如何？'},{question:'他威胁我，应该复合吗？'},{question:'我们关系'+'a'.repeat(300)},{plan:'yn'},{mode:'open'},{plan:'triangle'},{picks:picks.slice(1)},{picks:[picks[0],...picks.slice(0,2)]},{picks:[...picks.slice(1),{id:1,rev:null}]}]) {
    await a('create',{...data,...invalid},400);
  }
  const {id} = await a('create',{...data,ai:'private',picks:picks.map(p => ({...p,detail:'private'}))});
  const preview = await b('room',{id});
  assert.deepEqual(preview.question,{text:question});
  assert.deepEqual(Object.keys(preview).sort(),['closed','expires','id','mode','owner','plan','question','results']);
  assert.deepEqual(preview.results,[]);
  await b('join',{id,selected:[1,1,2]},400);
  assert.deepEqual((await a('room',{id})).results,[]);
  const paired = await b('join',{id,selected:[4,6,9]});
  assert.deepEqual(paired.results[0].a,picks);
  assert.deepEqual((await a('room',{id})).results,paired.results);
  assert.deepEqual((await other('room',{id})).results,[]);
  await other('join',{id,selected:[1,2,3]},409);
  const {pairInput} = await import('../server/pair-reading.js');
  const input = pairInput({...paired,...paired.results[0],language:'zh'});
  assert.equal(input.question,question);
  assert.equal(input.cards[0].A.orientation,'逆位');
});

test('good fortune works for solo questions without a partner and as a shared theme', async () => {
  const {canPair} = await import('../src/features/pair/solo.js');
  const {pairInput} = await import('../server/pair-reading.js');
  for (const text of ['最近有什么好事发生？','下周会有好 运吗','会收到好消息吗？','What good things are coming?']) {
    assert.ok(canPair(text,'one'));
    assert.equal(canPair(text,'yn'),false);
  }
  assert.equal(canPair('受到骚扰后能转运吗？','one'),false);
  assert.equal(canPair('明天适合去面试吗？','three'),false);
  const {client} = platform(), host = await client(), guest = await client();
  await host('register');
  const {id} = await host('create',{...form,question:'lucky'});
  const room = await guest('join',{id,selected:form.selected});
  const input = pairInput({...room,...room.results[0],language:'zh'});
  assert.ok(!('relationship' in input));
  assert.equal(input.question,'我们能给彼此带来什么好运？');
});

test('free questions use the solo filter and recommend but do not mandate a spread', async () => {
  const {recommendSpread,canPair} = await import('../src/features/pair/solo.js');
  for (const [text,plan] of [
    ['我们接下来的关系会怎样发展？','time'],['我们要不要继续合作？','trade'],
    ['最近会有什么好运？','one'],['为什么我们越来越疏远？','triangle'],
    ['我们怎样才能更好地沟通？','three'],['How will our relationship evolve?', 'time'],
    ['下周面试能过吗？',null],['',null],['我们关系'+'a'.repeat(300),null],
  ]) {
    assert.equal(recommendSpread(text),plan);
    assert.equal(canPair(text,'three'),!!plan);
  }
  const {client} = platform(), host = await client(), guest = await client();
  const text = '我们要不要继续合作？ | <新项目>';
  const data = {...form,question:{text,source:'solo'},mode:'open'};
  await host('create',data,403);
  await host('register');
  for (const q of ['', '考试能过吗', '我们关系'+'x'.repeat(300), null]) await host('create',{...data,question:{text:q}},400);
  const {id} = await host('create',data);
  const room = await guest('room',{id});
  assert.deepEqual(room.question,{text,source:'pair'});
  assert.deepEqual((await host('session')).history[0].question,room.question);
  assert.equal(room.plan,'three');
  assert.deepEqual(room.results,[]);
  const result = await guest('join',{id,selected:[2,4,6]});
  const {pairInput} = await import('../server/pair-reading.js');
  assert.equal(pairInput({...result,...result.results[0],language:'zh'}).question,text);
});

test('duet draws keep guest and shared card private until consent and omit names from AI',async () => {
  const {pairInput} = await import('../server/pair-reading.js');
  const {resonance,axes} = await import('../src/features/pair/resonance.js');
  const {client}=platform(),host=await client(),guest=await client();
  await host('register');
  const selected=[2,6,37,69];
  const room=await host('create',{...form,question:{text:'我们到底有多合拍？'},relationship:'love',plan:'destiny',nickname:'小禾',selected,mode:'open'});
  const {id}=room;
  const invitation=await guest('room',{id});
  assert.equal(invitation.hostName,'小禾');
  assert.deepEqual(invitation.results,[]);
  const result=(await guest('join',{id,selected,nickname:'一朵云'})).results[0];
  assert.ok(result.bridge && ![...result.a,...result.b].some(p=>p.id===result.bridge.id));
  const waiting=await host('room',{id});
  assert.deepEqual(waiting.results,[]);
  assert.ok(!JSON.stringify(waiting).includes('一朵云'));
  await guest('share',{id,result:result.id});
  const visible=(await host('room',{id})).results[0];
  assert.equal(visible.guestName,'一朵云');
  assert.deepEqual(visible.bridge,result.bridge);
  const match=resonance(visible);
  assert.deepEqual(match,resonance(result));
  assert.deepEqual(match,resonance({a:visible.b,b:visible.a}));
  assert.equal(match.values.length,5);
  assert.equal(match.total,Math.round(match.values.reduce((sum,v,k)=>sum+v*axes[k][1],0)/100));
  const input=pairInput({...room,...visible,language:'zh'});
  assert.ok(!('relationship' in input));
  assert.ok(input.shared_card.card);
  assert.doesNotMatch(JSON.stringify(input),/一朵云|小禾/);
  assert.notEqual((await host('poster',{id})).qr,(await guest('poster',{id,publicCard:true})).qr);
});

test('all five affinity portraits occur across the deck and scores stay in range',async () => {
  const {resonance} = await import('../src/features/pair/resonance.js');
  const bins=[0,0,0,0,0];
  for(let x=0;x<78;x++)for(let y=0;y<78;y++){
    const {peak,values}=resonance({a:[{id:x,rev:false}],b:[{id:y,rev:false}]});
    assert.ok(values.every(v=>v>=0 && v<=100));
    bins[peak]++;
  }
  assert.ok(bins.every(n=>n>300 && n<2500));
});

test('exploration themes work in both languages and custom questions pick a lens', async()=>{
  const {themes,topicFor}=await import('../src/features/pair/themes.js');
  const {canPair}=await import('../src/features/pair/solo.js');
  for(const [,first,second] of Object.values(themes)){
    for(const q of [first,second].flatMap(q=>q.split('|')))assert.ok(canPair(q,'resonance'),q);
  }
  for(const [text,theme] of [['我们能长久吗','future'],['我们的第一印象','image'],['我和他互相吸引吗','feeling'],['我们怎么沟通','rhythm'],['我们一起合作好吗','team']])
    assert.equal(topicFor({text}),theme);
  const {publicQuestion}=await import('../src/features/pair/catalog.js');
  assert.deepEqual(publicQuestion({text:'我们合拍吗',relationship:'crush'}),{text:'我们合拍吗'});
});

test('only selected sky points travel, unknown birth hour drops angles and Moon, aspects wrap',async()=>{
  const {cleanPoints,synastry}=await import('../server/synastry.js');
  const {project}=await import('../src/features/pair/themes.js');
  const birth={timeKnown:false,planets:{Moon:20,Sun:2,Mercury:359,Venus:125},asc:81,uncertain:['Sun']};
  assert.deepEqual(project(birth,'image'),{approx:true,points:{V:1250}});
  assert.deepEqual(project(birth,'rhythm'),{approx:true,points:{C:3590}});
  const q={theme:'rhythm'};
  const a=cleanPoints({points:{C:3590,L:12,S:-2,V:2321,A:200},approx:true,date:'no'},q);
  assert.deepEqual(a,{approx:true,points:{C:3590}});
  const exact=(points)=>({approx:false,points});
  assert.equal(synastry(q,a,exact({L:10})).notes[0],'A水星合B月亮');
  assert.match(synastry(q,a,exact({C:440})).notes[0],/仅元素/);
  assert.equal(synastry(q,a,null),null);
  assert.equal(synastry({theme:'feeling'},exact({V:100}),exact({M:1300})).notes[0],'A金星拱B火星');
  assert.equal(synastry({theme:'future'},exact({T:100}),exact({S:1900})).notes[0],'A土星冲B太阳');
});

test('shared prompt stays compact and each open guest opts into synastry separately',async t=>{
  const {client}=platform(), host=await client(), one=await client(), two=await client();
  await host('register');
  const chart={points:{S:320,L:310,C:300},approx:false,date:'1999-06-18',city:'Shenzhen'};
  const {id}=await host('create',{...form,question:{text:'我们怎么沟通？'},theme:'rhythm',relationship:'crush',wish:'secretwish',mode:'open',plan:'resonance',chart});
  const preview=await one('room',{id});
  assert.equal(preview.skyOffer,true);
  assert.doesNotMatch(JSON.stringify(preview),/crush|relationship|chart|points|secretwish|1999/);
  const first=(await one('join',{id,selected:form.selected,chart})).results[0];
  const second=(await two('join',{id,selected:form.selected})).results[0];
  assert.equal(first.withSky,true);
  assert.equal(second.withSky,undefined);
  assert.doesNotMatch(JSON.stringify(first),/notes|points|approx/);
  const requests=[];
  t.mock.method(globalThis,'fetch',async (_,options)=>{
    const [prompt,msg]=JSON.parse(options.body).messages;
    assert.ok(prompt.content.length<350);
    assert.doesNotMatch(msg.content,/Shenzhen|1999|secretwish|relationship|crush|points|approx/);
    const input=JSON.parse(msg.content);
    requests.push(input);
    const content={conclusion:'结论',overview:'总览',blind_spot:'盲点',advice:'建议',discussion:'问题',comparisons:input.cards.map(({position})=>({position,comparison:'解读'}))};
    return Response.json({choices:[{message:{content:JSON.stringify(content)}}]});
  });
  await one('read',{id,result:first.id});
  await two('read',{id,result:second.id});
  assert.equal(requests[0].sky.anchor,'相处表达');
  assert.equal(requests[0].sky.notes.length,2);
  assert.equal(requests[1].sky,undefined);
  const room=await host('create',form);
  const reply=await one('join',{id:room.id,selected:form.selected,chart});
  assert.equal(reply.results[0].withSky,undefined);
});

test('a heart is invisible to the other participant until mutual consent, scoped per shared match',async()=>{
  const {client}=platform(), host=await client(), one=await client(), two=await client();
  await host('register');
  const {id}=await host('create',{...form,mode:'open'});
  const join=async c=>({id,result:(await c('join',{id,selected:form.selected})).results[0].id,willing:true,consent:true});
  const a=await join(one),b=await join(two);
  await one('heart',a,400);
  await one('share',a);await two('share',b);
  const before=await one('room',{id});
  await host('heart',{...a,consent:false},400);
  await host('heart',{...a,willing:false},400);
  await host('heart',a);
  assert.deepEqual(await one('room',{id}),before);
  await two('heart',a,404);
  assert.equal((await two('heart',b)).results[0].mutual,undefined);
  assert.equal((await one('heart',a)).results[0].mutual,true);
  const {results}=await host('room',{id});
  assert.equal(results[0].mutual,true);
  assert.equal(results[1].myHeart,undefined);
  assert.equal(results[1].mutual,undefined);
});
