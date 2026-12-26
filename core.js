import {guide} from './guides.js'
export const defaults = [
  {id:'hiit',title:'标准 HIIT',work:30,rest:15,actions:7,rounds:3,roundRest:30,content:''},
  {id:'demo',title:'快速体验',work:4,rest:2,actions:2,rounds:2,roundRest:3,content:'深蹲、开合跳'}
]
export const labels = {work:'运动',rest:'动作间休息',actions:'每回合动作',rounds:'回合数',roundRest:'回合间休息'}
export const ranges = {work:[1,600],rest:[0,600],actions:[1,30],rounds:[1,20],roundRest:[0,900]}
export const duration = p => (p.work*p.actions+p.rest*(p.actions-1))*p.rounds+(p.rounds-1)*p.roundRest
export const pad = n => String(n).padStart(2,'0')
export function clock(n) {
  n = Math.max(0,Math.ceil(n))
  return (n>=3600 ? Math.floor(n/3600)+':':'') + pad(Math.floor(n/60)%60)+':'+pad(n%60)
}
export const lengthText = n => (n>=3600?Math.floor(n/3600)+'小时':'')+(Math.floor(n/60)%60?Math.floor(n/60)%60+'分':'')+(n%60||!n?n%60+'秒':'')
export const key = d => [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')
export const date = k => new Date(k+'T12:00:00')
export function shift(d,n) {
  return new Date(d.getFullYear(),d.getMonth(),d.getDate()+n,12)
}
export function month(d) {
  const first=new Date(d.getFullYear(),d.getMonth(),1,12)
  const cells=Array((first.getDay()+6)%7).fill(null)
  for(let t=first;t.getMonth()===d.getMonth();t=shift(t,1)) cells.push(key(t))
  return cells
}
export function stats(records,now=new Date()) {
  const days=new Map()
  let total=0,week=0,monthly=0
  const monday=key(shift(now,-((now.getDay()+6)%7)))
  for(const r of records) {
    const k=key(new Date(r.end))
    if(!days.has(k)) days.set(k,[])
    days.get(k).push(r)
    total+=r.seconds
    if(k>=monday && k<=key(now)) week+=r.seconds
    if(k.slice(0,7)===key(now).slice(0,7)) monthly+=r.seconds
  }
  let d=days.has(key(now))?now:shift(now,-1), streak=0
  while(days.has(key(d))){streak++; d=shift(d,-1)}
  return {days,total,week,monthly,streak,monday}
}

export function phases(p) {
  const names=p.content.split(/[、，,；;\n]/).map(s=>s.trim()).filter(Boolean)
  let end=0
  const list=[]
  const g=guide(p)
  function add(kind,round,action,name,n=p[kind]) {
    if(!n)return
    const start=end
    end+=n
    list.push({kind,round,action,name,start,end,seconds:n})
  }
  for(let r=1;r<=p.rounds;r++){
    for(let a=1;a<=p.actions;a++){
      if(g && p.protocol==='bang'){
        add('slow',r,a,g.pace[0],30)
        add('mid',r,a,g.pace[1],20)
        add('work',r,a,g.pace[2],10)
      }else{
        add('work',r,a,g?.pace[0]||names[a-1]||'运动')
        if(a<p.actions)add('rest',r,a,g?.pace[1]||'休息')
      }
    }
    if(r<p.rounds)add('roundRest',r,p.actions,'回合间休息')
  }
  return list
}
export function elapsed(s,now){
  return Math.min(duration(s.plan)*1000,s.acc+(s.since===null?0:Math.max(0,now-s.since)))
}
export function snapshot(s,list,now){
  const ms=elapsed(s,now),time=ms/1000
  const i=list.findIndex(x=>x.end>time)
  if(i<0)return {done:true,ms}
  const phase=list[i]
  return {ms,i,phase,next:list[i+1],remaining:Math.ceil(phase.end-time),total:Math.ceil(duration(s.plan)-time),ratio:(phase.end-time)/phase.seconds}
}
export function record(s,now){
  const ms=elapsed(s,now), seconds=Math.floor(ms/1000)
  if(!seconds) return null
  const end=seconds===duration(s.plan)&&s.since!==null?s.since+ms-s.acc:now
  return {id:s.id,start:s.start,end,seconds,plan:{...s.plan},note:''}
}
export function workTime(r){
  return phases(r.plan).filter(p=>['work','mid','slow'].includes(p.kind)).reduce((v,p)=>v+Math.max(0,Math.min(r.seconds,p.end)-p.start),0)
}
const validID = id => typeof id==='string' && /^[a-zA-Z0-9_-]{1,80}$/.test(id)
const validText = (s,n) => typeof s==='string'&&s.length<=n
const ranged = (x,min,max) => Number.isInteger(x)&&x>=min&&x<=max
export function validPlan(p){
  return !!p && validID(p.id)&&validText(p.title,40)&&p.title.trim()&&validText(p.content,500)
    &&(p.protocol===undefined||(typeof p.protocol==='string'&&!!guide(p)))
    &&Object.entries(ranges).every(([k,v])=>ranged(p[k],...v))
}
export function validateBackup(b) {
  if(!b||b.format!=='PaceLoop-Web-1'||!Array.isArray(b.records)||!Array.isArray(b.plans))return false
  return b.plans.every(validPlan)&&b.records.every(r=>r&&validID(r.id)&&validPlan(r.plan)
    &&ranged(r.start,0,253402214400000)&&ranged(r.end,r.start,253402214400000)
    &&ranged(r.seconds,1,duration(r.plan))&&validText(r.note,1000))
}
export function merge(old,items){
  const seen=new Set(old.map(x=>x.id))
  return old.concat(items.filter(x=>{if(seen.has(x.id))return false;seen.add(x.id);return true}))
}
