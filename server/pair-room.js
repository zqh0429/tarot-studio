import { cleanPoints, synastry } from './synastry.js';
import { positions, triangleDeal, publicQuestion } from '../src/features/pair/catalog.js';

const day = 86400000;
export const token = () => Array.from(crypto.getRandomValues(new Uint8Array(24)), n => n.toString(16).padStart(2,'0')).join('');
const fail = (error,status = 400) => Response.json({error},{status});
const ok = data => Response.json(data);

function deal(plan, selected) {
  const size = plan === 'triangle' ? 22 : 78;
  if (!Array.isArray(selected) || selected.length !== positions(plan).length || new Set(selected).size !== selected.length ||
      !selected.every((n,i) => Number.isInteger(n) && n >= 0 && n < size && (size !== 22 || n === triangleDeal[i]))) return null;
  const deck = Array.from({length:size},(_,i) => i);
  const random = crypto.getRandomValues(new Uint32Array(size + selected.length));
  for (let i = size - 1; i > 0; i--) {
    const j = random[i] % (i+1);
    [deck[i],deck[j]] = [deck[j],deck[i]];
  }
  return selected.map((n,i) => ({id:deck[n],rev:!!(random[size+i] & 1)}));
}
const closed = room => room.expires <= Date.now() || room.matches.length >= (room.mode === 'private' ? 1 : 20);
const visible = (room,m,actor) => m.until > Date.now() && (m.guest === actor || (room.owner === actor && m.shared));

export class PairRoom {
  constructor(ctx,env) {
    this.ctx = ctx;
    this.db = ctx.storage;
    this.rooms = env.PAIR_ROOMS;
  }
  async fetch(request) {
    const input = await request.json();
    return this.ctx.blockConcurrencyWhile(() => input.account ? this.account(input) : this.room(input));
  }
  async account({action,entry,id}) {
    const history = await this.db.get('history');
    if (!history && action !== 'register') return ok({account:false,history:[]});
    let items = (history || []).filter(item => item.until > Date.now());
    if (action === 'add') items = [entry,...items].slice(0,100);
    if (action === 'remove') items = items.filter(item => item.id !== id);
    if (!history || action === 'add' || action === 'remove' || items.length !== history.length) await this.db.put('history',items);
    return ok({account:true,history:items.map(r=>({...r,question:publicQuestion(r.question)}))});
  }
  async view(room,actor) {
    const owner = actor === room.owner;
    const {id,question,plan,mode,expires} = room;
    const results = [];
    for (const match of room.matches.filter(m => visible(room,m,actor))) {
      const {id,b,shared,until,ready,lockUntil} = match;
      results.push({id,a:room.a,b,shared,until,
        ...(match.sky && {withSky:true}),
        ...(match.hearts?.[owner?'a':'b'] && {myHeart:true}),
        ...(match.hearts?.a && match.hearts.b && {mutual:true}),
        ...(match.guestName && {guestName:match.guestName}),...(match.bridge && {bridge:match.bridge}),busy:lockUntil > Date.now(),reading:ready ? await this.db.get(id) : null});
    }
    return ok({id,question:publicQuestion(question),plan,mode,expires,owner,...(!owner && !closed(room) && !results.length && room.chart && {skyOffer:true}),...(room.hostName && {hostName:room.hostName}),closed:closed(room),count:owner ? room.matches.length : undefined,results});
  }
  async room({action,actor,data}) {
    let room = await this.db.get('room');
    const now = Date.now();
    if (action === 'create') {
      if (room) return fail('CONFLICT',409);
      const {id,question,plan,mode,language,selected} = data;
      const a = data.picks ?? deal(plan,selected);
      if (!a) return fail('BAD_INPUT');
      room = {id,question,plan,mode,language,owner:actor,a,chart:cleanPoints(data.chart,question),hostName:data.hostName,expires:now+3*day,matches:[]};
      await this.db.setAlarm(room.expires);
      await this.db.put('room',room);
      return this.view(room,actor);
    }
    if (!room || (room.expires <= now && !room.matches.some(m => m.until > now))) return fail('NOT_FOUND',404);
    const owner = room.owner === actor;
    if (action === 'room') return this.view(room,actor);
    if (action === 'cancel') {
      if (!owner || room.matches.length) return fail('CLOSED',409);
      await this.db.deleteAll();
      return ok({});
    }
    if (action === 'join') {
      if (owner) return fail('HOST',403);
      if (room.matches.some(m => m.guest === actor)) return this.view(room,actor);
      if (closed(room)) return fail('CLOSED',409);
      const b = deal(room.plan,data.selected);
      if (!b) return fail('BAD_INPUT');
      let bridge;
      if (room.plan === 'destiny') {
        const seen = new Set([...room.a,...b].map(p=>p.id));
        const free = Array.from({length:78},(_,i)=>i).filter(id=>!seen.has(id));
        const [index,orientation] = crypto.getRandomValues(new Uint32Array(2));
        bridge = {id:free[index % free.length],rev:!!(orientation & 1)};
      }
      const sky=synastry(room.question,room.chart,cleanPoints(data.chart,room.question));
      room.matches.push({sky,guest:actor,guestName:data.guestName,id:token(),b,bridge,until:now+7*day,shared:room.mode === 'private'});
      if(closed(room)) delete room.chart;
      await this.db.setAlarm(room.chart ? room.expires : room.matches[0].until);
    } else {
      const match = room.matches.find(m => m.id === data.result && visible(room,m,actor));
      if (!match) return fail('NOT_FOUND',404);
      if (action === 'share' && !owner) match.shared = true;
      else if(action==='heart' && match.shared) {
        match.hearts ??= {};
        match.hearts[owner?'a':'b']=true;
      } else if (action === 'claim') {
        if (match.ready || match.lockUntil > now) return this.view(room,actor);
        match.lock = token();
        match.lockUntil = now + 120000;
        await this.db.put('room',room);
        const {question,plan,language,a} = room;
        return ok({lock:match.lock,input:{question:publicQuestion(question),plan,language,a,b:match.b,bridge:match.bridge,sky:match.sky}});
      } else if (action === 'release' || action === 'finish') {
        if (!match.lock || match.lock !== data.lock) return fail('CONFLICT',409);
        delete match.lock;
        delete match.lockUntil;
        if (action === 'finish') {
          match.ready = true;
          await this.db.put({room,[match.id]:data.reading});
          return this.view(room,actor);
        }
      } else return fail('BAD_INPUT');
    }
    await this.db.put('room',room);
    return this.view(room,actor);
  }
  async alarm() {
    await this.ctx.blockConcurrencyWhile(async () => {
      const room = await this.db.get('room');
      if (!room) return;
      const now = Date.now();
      if (closed(room)) delete room.chart;
      const expired = room.matches.filter(m => m.until <= now);
      room.matches = room.matches.filter(m => m.until > now);
      if (!room.matches.length && room.expires <= now) {
        const owner = this.rooms.get(this.rooms.idFromName('account:'+room.owner));
        const response = await owner.fetch('https://pair.internal/',{
          method:'POST',body:JSON.stringify({account:true,action:'remove',id:room.id}),
        });
        if (!response.ok) throw Error('HISTORY_CLEANUP');
        return this.db.deleteAll();
      }
      if (expired.length) await this.db.delete(expired.map(m => m.id));
      await this.db.put('room',room);
      await this.db.setAlarm(room.chart ? Math.min(room.matches[0]?.until ?? Infinity,room.expires) : room.matches[0]?.until || room.expires);
    });
  }
}
