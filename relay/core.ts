// Synthetic examples. The reference rubric is for training, never for hiring.
export const choices = ['Supported', 'Incorrect', 'Not enough evidence'] as const;
export type Choice = typeof choices[number];
export const cases = [
  {id:'parcel', topic:'Order status', title:'Did the package arrive?',
   facts:['09:10   Out for delivery','15:45   Delivery attempted','16:02   Pickup scheduled'],
   claim:'The customer received the parcel at 3:45 PM.',
   answer:1, why:'3:45 PM marks an attempted delivery. The next step was pickup. The assistant reported a completed handoff.'},
  {id:'sales', topic:'Sales analysis', title:'Check the growth rate',
   facts:['April revenue      $80,000','May revenue       $92,000','Both figures exclude tax'],
   claim:'Revenue increased by 15% from April to May.',
   answer:0, why:'The increase was $12,000. Dividing by the April baseline of $80,000 gives 15%.'},
  {id:'refund', topic:'Customer support', title:'Does the order qualify?',
   facts:['Returns allowed within 14 days of delivery','Order placed on August 1','Return requested on August 20'],
   claim:'The return window has expired.',
   answer:2, why:'The policy starts on delivery. The order date alone cannot establish when the return window closed.'},
  {id:'signal', topic:'Data quality', title:'What did the camera see?',
   facts:['Last reading at 11:58 AM     42 people','12:00 PM     Connection lost','No later frames received'],
   claim:'The platform was empty at noon.',
   answer:2, why:'A missing reading is not a count of zero. No frame establishes how many people were there at noon.'},
  {id:'stock', topic:'Inventory', title:'Can the order ship?',
   facts:['On hand     120 units','Reserved for other orders     35 units','New order     90 units'],
   claim:'The warehouse needs five more units to fill this order.',
   answer:0, why:'Only 85 units are available after reservations. The new order requires 90.'},
  {id:'cutoff', topic:'Forecast review', title:'Was the forecast valid?',
   facts:['Forecast locked on September 1','Inputs must precede September 1','The model used September 10 sales'],
   claim:'The forecast used only information available when it was locked.',
   answer:1, why:'September 10 sales were unavailable on September 1. Rebuild the forecast with an earlier data cutoff.'}
];
export type Review = {id:string; task:string; choice:Choice};
export type Row = Review & {sent:boolean};
export type State = {session:string; rows:Row[]; paused:boolean};
export type Store = {read:()=>string|null; write:(s:string)=>void};
export type Receipt = {id:string;task:string;choice:string};
export type Send = (review:Review)=>Promise<Receipt>;
export const correct = (r:Review) => cases.some(c=>c.id===r.task && choices[c.answer]===r.choice);
export function load(store:Store, uuid:()=>string):State {
  const raw=store.read();
  if(raw===null) return {session:uuid(), rows:[], paused:false};
  const s=JSON.parse(raw) as State;
  if(typeof s.session!=='string'||!s.session||typeof s.paused!=='boolean'||!Array.isArray(s.rows)||
     s.rows.length>cases.length||s.rows.some((r:Row,i:number)=>r.task!==cases[i].id||
        r.id!==s.session+'-'+r.task||!choices.includes(r.choice)||typeof r.sent!=='boolean'))
    throw Error('Invalid saved data');
  return s;
}
// Serial outbox: commit locally before transport, merge acknowledgments into latest state.
export class Ledger {
  store:Store; state:State; send:Send; changed:()=>void; uuid:()=>string;
  busy=false; notice=''; retryable=false; blocked=false; suspended=false;
  constructor(store:Store, send:Send, uuid:()=>string, changed:()=>void){
    this.store=store; this.uuid=uuid; this.state=load(store,uuid);
    this.send=send; this.changed=changed;
  }
  get pending(){return this.state.rows.filter(x=>!x.sent).length}
  private commit(s:State){
    this.store.write(JSON.stringify(s));
    this.state=s;
    this.changed();
  }
  // Suspend synchronously before asynchronous credential removal. Background triggers
  // must not restart transmission with the old key during sign-out.
  suspend(){
    if(this.busy||this.suspended)return false;
    this.suspended=true;this.changed();return true;
  }
  resume(){this.suspended=false;this.changed();void this.sync()}
  pause(value:boolean){
    if(this.suspended)return;
    this.commit({...this.state,paused:value});
    if(!value)void this.sync(true)
  }
  decide(task:string,choice:Choice){
    const s=this.state;
    if(this.suspended||cases[s.rows.length]?.id!==task||!choices.includes(choice))return false;
    if(!this.blocked)this.notice='';
    this.commit({...s,rows:[...s.rows,{id:s.session+'-'+task,task,choice,sent:false}]});
    void this.sync();
    return true;
  }
  restart(){
    if(this.suspended||this.busy||this.pending||this.state.rows.length!==cases.length)return false;
    this.notice='';this.commit({session:this.uuid(),rows:[],paused:false});return true;
  }
  async sync(manual=false){
    // An authentication failure, conflict or invalid receipt needs human action.
    // Reconnect/foreground events may retry transient failures, not terminal ones.
    if(this.suspended||this.busy||this.state.paused||!this.pending||this.blocked&&!manual)return;
    this.busy=true;this.retryable=false;this.blocked=false;this.notice='';this.changed();
    try{
      while(!this.state.paused){
        const next=this.state.rows.find(x=>!x.sent);
        if(!next)break;
        const {id,task,choice}=next;
        const ack=await this.send({id,task,choice});
        if(ack.id!==id||ack.task!==task||ack.choice!==choice)throw Error('Mismatched receipt');
        this.commit({...this.state,rows:this.state.rows.map(x=>x.id===id?{...x,sent:true}:x)});
      }
    }catch(e){
      const reason=e instanceof Error?e.message:'';
      this.retryable=!['Conflict','Unauthorized','Invalid','Mismatched receipt'].includes(reason);
      this.blocked=!this.retryable;
      this.notice=reason==='Unauthorized'?'Access expired. Sign out and enter a new key for the same reviewer.':
        reason==='Conflict'?'Conflicting receipt. Review the server record.':
        this.retryable?'Saved locally. Retry when connected.':'Review rejected. Your local copy is safe.';
    }finally{this.busy=false;this.changed()}
  }
}
export function transport(url:string, token:string):Send{
  return async record=>{
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),8000);
    try{
      const response=await fetch(url.replace(/\/$/,'')+'/reviews',{
        method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
        body:JSON.stringify(record),signal:controller.signal,redirect:'error'});
      if(!response.ok)throw Error(response.status===409?'Conflict':response.status===401?'Unauthorized':
        response.status===422?'Invalid':'Unavailable');
      return await response.json() as Receipt;
    }finally{clearTimeout(timer)}
  };
}
export const localDemo:Send=async record=>({...record});
