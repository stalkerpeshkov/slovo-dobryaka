import {DurableObject} from 'cloudflare:workers';
import {nextFortune} from './index.js';
export {default} from './index.js';
export class FortuneHistory extends DurableObject {
 take(){
  const state=nextFortune(this.ctx.storage.kv.get('recent')??[]);
  this.ctx.storage.kv.put('recent',state.recent);
  return state.fortune;
 }
}