import qrcode from 'qrcode-generator';
import { questions, spreads } from '../src/features/pair/catalog.js';
import { canPair, validHand } from '../src/features/pair/solo.js';
import { themes } from '../src/features/pair/themes.js';
import { token } from './pair-room.js';
import { pairInput } from './pair-reading.js';

const actions = ['session','register','login','logout','create','room','join','cancel','poster','share','read','heart'];
const reply = (data,status=200) => Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const fail = (error,status=400) => reply({error},status);
const nickname = value => typeof value === 'string'
  ? Array.from(value.replace(/[\p{Cc}\p{Cf}]/gu,'').trim()).slice(0,12).join('') : '';
const validId = id => typeof id === 'string' && /^[0-9a-f]{48}$/.test(id);
async function hash(value) {
  const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest),n => n.toString(16).padStart(2,'0')).join('');
}
function setSession(data,value,secure) {
  const response = reply(data);
  response.headers.set('Set-Cookie',`pair_session=${value}; HttpOnly; SameSite=Lax; Path=/api/pair; Max-Age=31536000${secure ? '; Secure' : ''}`);
  return response;
}
async function readPair(request,env,ip,room,result,complete) {
  const access = env.READING_ACCESS_CODE?.trim();
  if (access && request.headers.get('X-Reading-Code') !== access) return fail('ACCESS_REQUIRED',403);
  const claim = await room('claim',{result});
  const {lock,input,...view} = await claim.json();
  if (!lock) return reply(view,claim.status);
  let finished = false;
  try {
    const key = env.WOCHOVY_API_KEY?.trim();
    if (!key) return fail('KEY_REQUIRED',503);
    if (!(await env.READING_LIMIT.limit({key:ip})).success) return fail('RATE',429);
    const response = await complete(pairInput(input),key,request.signal,true);
    if (!response.ok) return response;
    const saved = await room('finish',{result,lock,reading:await response.json()});
    finished = saved.ok;
    return reply(await saved.json(),saved.status);
  } finally {
    if (!finished) await room('release',{result,lock});
  }
}
export async function handlePair(request,env,body,complete) {
  const url = new URL(request.url), action = url.pathname.slice('/api/pair/'.length);
  if (!actions.includes(action)) return fail('NOT_FOUND',404);
  if (request.method !== 'POST') return fail('METHOD',405);
  if (request.headers.get('Origin') !== url.origin) return fail('ORIGIN',403);
  if (!env.PAIR_ROOMS) return fail('UNAVAILABLE',503);
  const data = await body(request,4096).catch(() => null);
  if (!data || typeof data !== 'object' || Array.isArray(data)) return fail('BAD_INPUT');
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  if (!(await env.PAIR_LIMIT.limit({key:ip})).success) return fail('RATE',429);
  const secure = url.protocol === 'https:';
  const cookie = request.headers.get('Cookie')?.match(/(?:^|;\s*)pair_session=(g[0-9a-f]{48}|u[0-9a-f]{64})(?:;|$)/)?.[1];
  const guest = {account:false,history:[],restricted:!!env.READING_ACCESS_CODE?.trim()};
  if (action === 'logout' || (!cookie && action === 'session')) return setSession(guest,'g'+token(),secure);
  if (!cookie && action !== 'login') return fail('SESSION',401);
  const seed = cookie?.slice(1);
  const isGuest = cookie?.startsWith('g');
  if (action === 'register' && !isGuest) return fail('CONFLICT',409);
  if (action === 'login' && (typeof data.code !== 'string' || !/^[a-f0-9]{64}$/.test(data.code))) return fail('BAD_CODE',403);
  // Upgrading a guest keeps their existing pairs; a login cookie cannot recover the code.
  const code = action === 'login' ? data.code : isGuest ? await hash('recovery:'+seed) : null;
  const session = code ? await hash('session:'+code) : seed;
  const actor = await hash('actor:'+session);
  function call(name,payload) {
    const stub = env.PAIR_ROOMS.get(env.PAIR_ROOMS.idFromName(name));
    return stub.fetch('https://pair.internal/',{method:'POST',body:JSON.stringify(payload)});
  }
  const account = async (action,extra={}) => (await call('account:'+actor,{account:true,action,...extra})).json();
  if (['register','session','login'].includes(action)) {
    if (action === 'session' && isGuest) return reply(guest);
    const info = {...guest,...await account(action)};
    if (!info.account) return fail('BAD_CODE',403);
    if (action === 'session') return reply(info);
    if (action === 'register') info.code = code;
    return setSession(info,'u'+session,secure);
  }
  const id = action === 'create' ? token() : data.id;
  if (!validId(id)) return fail('NOT_FOUND',404);
  const room = (op,fields={}) => call('room:'+id,{action:op,actor,data:fields});
  if (action === 'create') {
    const {plan,mode,language,picks} = data;
    if (picks === undefined && (isGuest || !(await account('session')).account)) return fail('LOGIN',403);
    let question = data.question, draw;
    if (!spreads.includes(plan) || !['private','open'].includes(mode) || !['zh','en'].includes(language)) return fail('BAD_INPUT');
    if (picks !== undefined) {
      if (['stars','destiny','resonance'].includes(plan) || mode !== 'private' || data.selected !== undefined || !canPair(question,plan) || !validHand(plan,picks)) return fail('BAD_INPUT');
      question = {text:question};
      draw = {chart:data.chart,picks:picks.map(({id,rev}) => ({id,rev}))};
    } else {
      if (typeof question !== 'string' || !Object.hasOwn(questions,question)) {
        if (!canPair(question?.text,plan)) return fail('BAD_INPUT');
        question = {text:question.text.trim(),source:'pair'};
        if (typeof data.theme === 'string' && Object.hasOwn(themes,data.theme)) question.theme=data.theme;
      }
      draw = {chart:data.chart,selected:data.selected,hostName:nickname(data.nickname)};
    }
    const response = await room(action,{id,question,plan,mode,language,...draw});
    const view = await response.json();
    if (response.ok && !isGuest) await account('add',{entry:{id,question,plan,mode,until:view.expires+7*86400000}});
    return reply(view,response.status);
  }
  if (action === 'poster') {
    const qr = qrcode(0,'M');
    qr.addData(data.publicCard === true ? `${url.origin}/#pair` : `${url.origin}/#pair/${id}`);
    qr.make();
    return reply({qr:qr.createDataURL(6)});
  }
  if (action === 'read') return readPair(request,env,ip,room,data.result,complete);
  if(action==='heart' && (data.willing!==true || data.consent!==true)) return fail('BAD_INPUT');
  const response = await room(action,{selected:data.selected,result:data.result,guestName:nickname(data.nickname),
    ...(action==='join' && {chart:data.chart})});
  if (action === 'cancel' && response.ok) await account('remove',{id});
  return reply(await response.json(),response.status);
}
