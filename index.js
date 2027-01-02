import { FORTUNES } from './fortunes.js';
const WEIGHTS=[['good',0.65],['witty',0.30],['roast',0.05]];
export const random=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;
export function pickFortune(draw=random,recent=[]) {
 const r=draw(); let category=r<WEIGHTS[0][1]?'good':r<WEIGHTS[0][1]+WEIGHTS[1][1]?'witty':'roast';
 const poolFor=c=>FORTUNES[c].map((text,i)=>({category:c,text,id:c+':'+i})).filter(f=>!recent.includes(f.id));
 let pool=poolFor(category);
 if(!pool.length){
  const available=WEIGHTS.filter(([c])=>poolFor(c).length);
  let roll=draw()*available.reduce((total,[,weight])=>total+weight,0);
  category=available.at(-1)[0];
  for(const [c,weight] of available){if(roll<weight){category=c;break}roll-=weight}
  pool=poolFor(category);
 }
 return pool[Math.floor(draw()*pool.length)];
}
export function nextFortune(recent,draw=random){
 const fortune=pickFortune(draw,recent);
 return {fortune,recent:[...recent,fortune.id].slice(-10)};
}
const greeting='🔮 Слово Добряка\n\nПолучить предсказание: /future или /good.\nВ любом чате введи @имя_бота и выбери предсказание.\nЭто шутки, а не настоящие предсказания.';
function json(payload,status=200){return Response.json(payload,{status});}
async function validSecret(a,b){
 if(typeof a!=='string'||typeof b!=='string'||!b||a.length>256||b.length>256)return false;
 const hash=async s=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
 const [x,y]=await Promise.all([hash(a),hash(b)]);let diff=0;for(let i=0;i<x.length;i++)diff|=x[i]^y[i];return diff===0;
}
// Address the requester in both inline and command mode; keep message text plain.
function addressedFortune(user,text){
 const username=typeof user?.username==='string'&&/^[A-Za-z0-9_]+$/.test(user.username)?'@'+user.username:null;
 const name=[user?.first_name,user?.last_name].filter(v=>typeof v==='string'&&v.trim()).join(' ').replace(/\s+/g,' ').trim().slice(0,128);
 return 'Пару ласковых для '+(username||name||'тебя')+':\n\n'+text;
}
export function telegramAction(update,username,draw,selected){
 if(update?.inline_query?.id){
  const q=update.inline_query;
  const {text}=(selected??pickFortune(draw));
  return {method:'answerInlineQuery',inline_query_id:q.id,cache_time:0,is_personal:true,results:[{type:'article',id:crypto.randomUUID(),title:'🔮 Получить предсказание',description:'Слово Добряка знает, что тебе сказать.',input_message_content:{message_text:addressedFortune(q.from,text)}}]};
 }
 const m=update?.message;
 if(!m||typeof m.text!=='string'||!Number.isSafeInteger(m.chat?.id)||!Number.isSafeInteger(m.message_id)||m.from?.is_bot)return null;
 const match=m.text.match(/^\/(future|fortune|good|start|help)(?:@([a-z0-9_]+))?(?:\s|$)/i);if(!match)return null;
 if(match[2]&&match[2].toLowerCase()!==String(username||'').toLowerCase())return null;
 const help=['start','help'].includes(match[1].toLowerCase());
 if(help&&m.chat.type!=='private'&&!match[2])return null;
 if(help)return {method:'sendMessage',chat_id:m.chat.id,text:greeting.replace('@имя_бота','@'+username),reply_parameters:{message_id:m.message_id,allow_sending_without_reply:true}};
 return {method:'sendMessage',chat_id:m.chat.id,text:addressedFortune(m.from,(selected??pickFortune(draw)).text),reply_parameters:{message_id:m.message_id,allow_sending_without_reply:true}};
}
export default{async fetch(request,env){
 const path=new URL(request.url).pathname;
 if(request.method==='GET'&&path==='/health')return json({ok:true,service:'slovo-dobryaka'});
 if(path!=='/telegram'||request.method!=='POST')return new Response('Not found',{status:404});
 if(!(await validSecret(request.headers.get('X-Telegram-Bot-Api-Secret-Token'),env.WEBHOOK_SECRET)))return new Response('Forbidden',{status:403});
 if(Number(request.headers.get('content-length')||0)>131072)return new Response('Too large',{status:413});
 let update;try{const body=await request.text();if(body.length>131072)return new Response('Too large',{status:413});update=JSON.parse(body)}catch{return new Response('Bad request',{status:400})}
 let action=telegramAction(update,env.BOT_USERNAME);
 if(action&&env.HISTORY){
  const inline=action.method==='answerInlineQuery';
  const isFortune=inline||/^\/(future|fortune|good)(?:@|\s|$)/i.test(update.message?.text||'');
  const identifier=inline?update.inline_query.from?.id:update.message?.chat?.id;
  if(isFortune&&Number.isSafeInteger(identifier)){
   const scope=(inline?'inline:':'chat:')+identifier;
   const hash=await crypto.subtle.sign('HMAC',await crypto.subtle.importKey('raw',new TextEncoder().encode(env.WEBHOOK_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']),new TextEncoder().encode(scope));
   const name=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
   try{
    const selected=await env.HISTORY.getByName(name).take();
    action=telegramAction(update,env.BOT_USERNAME,undefined,selected);
   }catch{return new Response('Try again',{status:503})}
  }
 }
 return action?json(action):new Response('OK');
}};
