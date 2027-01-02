import test from 'node:test';import assert from 'node:assert/strict';import worker,{pickFortune,nextFortune,telegramAction} from './index.js';import {FORTUNES} from './fortunes.js';
const username='SlovoDobryakaAgent';const env={BOT_USERNAME:username,WEBHOOK_SECRET:'test-secret'};
const message=(text,chatType='group')=>({message:{text,chat:{id:-10,type:chatType},message_id:1,from:{id:1}}});
test('100 unique fortunes, categories and random thresholds',()=>{const all=Object.values(FORTUNES).flat();assert.equal(all.length,100);assert.equal(new Set(all).size,100);for(const [roll,category] of [[0,'good'],[.649,'good'],[.65,'witty'],[.949,'witty'],[.95,'roast'],[.999,'roast']]){let calls=0;assert.equal(pickFortune(()=>calls++?0:roll).category,category)}});
test('commands respond only to the intended bot',()=>{assert.equal(telegramAction(message('/future@PredskazBot'),username),null);assert.equal(telegramAction(message('привет'),username),null);assert.equal(telegramAction(message('/futurex'),username),null);assert.equal(telegramAction(message('/future@SLovoDobryakaAgent'),username).method,'sendMessage');assert.equal(telegramAction(message('/good'),username).chat_id,-10);assert.equal(telegramAction(message('/help'),username),null);assert.match(telegramAction(message('/start','private'),username).text,/Слово Добряка/)});
test('inline result is personal and hides fortune until selection',()=>{const r=telegramAction({inline_query:{id:'42',query:''}},username);assert.equal(r.method,'answerInlineQuery');assert.equal(r.results.length,1);assert.equal(r.cache_time,0);assert.equal(r.is_personal,true);assert(r.results[0].input_message_content.message_text)});
test('webhook checks secret and refuses invalid payloads',async()=>{const req=(body,secret)=>new Request('https://worker.test/telegram',{method:'POST',body,headers:{'X-Telegram-Bot-Api-Secret-Token':secret}});assert.equal((await worker.fetch(req('{}','wrong'),env)).status,403);assert.equal((await worker.fetch(req('{','test-secret'),env)).status,400);const response=await worker.fetch(req(JSON.stringify(message('/future')), 'test-secret'),env);assert.equal(response.status,200);assert.equal((await response.json()).method,'sendMessage');assert.equal(await(await worker.fetch(req(JSON.stringify(message('hi')), 'test-secret'),env)).text(),'OK');assert.equal((await worker.fetch(new Request('https://worker.test/health'),env)).status,200)});

test('no repeated phrase among the preceding ten even with forced roast rolls',()=>{
 let recent=[];for(let i=0;i<150;i++){const prev=[...recent];const x=nextFortune(recent,()=>.99);assert(!prev.includes(x.fortune.id));recent=x.recent;assert(recent.length<=10)}
});
test('chat isolation, inline scope, stable persistence and no writes for help or third-party commands',async()=>{
 const states=new Map(); let count=0;
 const binding={getByName(name){return {take(){count++;let x=nextFortune(states.get(name)||[],()=>0);states.set(name,x.recent);return x.fortune}}}};
 const env2={...env,HISTORY:binding};
 const call=async update=>{let r=await worker.fetch(new Request('https://worker.test/telegram',{method:'POST',headers:{'X-Telegram-Bot-Api-Secret-Token':'test-secret'},body:JSON.stringify(update)}),env2);return r.json()};
 const seen=[];for(let i=0;i<22;i++){const r=await call(message('/future'));assert(!seen.slice(-10).includes(r.text));seen.push(r.text)}
 const other=message('/future');other.message.chat.id=-20;assert.equal((await call(other)).text,seen[0]);
 const inline=await call({inline_query:{id:'42',query:'',from:{id:1}}});assert.equal(inline.results[0].input_message_content.message_text,seen[0]);
 const before=count;await call(message('/start','private'));assert.equal(count,before);
 await worker.fetch(new Request('https://worker.test/telegram',{method:'POST',headers:{'X-Telegram-Bot-Api-Secret-Token':'test-secret'},body:JSON.stringify(message('/future@PredskazBot'))}),env2);assert.equal(count,before);
 assert.equal(states.size,3);assert([...states.keys()].every(k=>/^[0-9a-f]{64}$/.test(k)));
});

test('addresses inline and command requester with username or display name',()=>{
 const selected={text:'Тестовая реплика'};
 const inline=from=>telegramAction({inline_query:{id:'42',from}},username,undefined,selected).results[0].input_message_content.message_text;
 assert.equal(inline({id:1,username:'stalkerpeshkov',first_name:'Сергей'}),'Пару ласковых для @stalkerpeshkov:\n\nТестовая реплика');
 assert.equal(inline({id:2,first_name:'Иван',last_name:'Иванов'}),'Пару ласковых для Иван Иванов:\n\nТестовая реплика');
 assert.equal(inline({id:3,first_name:'<b>Имя</b>'}),'Пару ласковых для <b>Имя</b>:\n\nТестовая реплика');
 const command=message('/good');command.message.from.username='test_user';
 assert.equal(telegramAction(command,username,undefined,selected).text,'Пару ласковых для @test_user:\n\nТестовая реплика');
 });
