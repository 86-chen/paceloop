import icons from './icons.js'
import {defaults,labels,ranges,duration,pad,clock,lengthText,key,date,shift,month,stats,phases,elapsed,snapshot,record,workTime,validPlan,validateBackup,merge} from './core.js'
import {library,guide} from './guides.js'
import {prime,cue,stopVoice,awake} from './cues.js'

const $=s=>document.querySelector(s), view=$('#view'),dialog=$('#modal')
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const icon=(name,n=20)=>`<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`
const btn=(act,text,cls='',aria='')=>`<button type="button" class="${cls}" data-do="${act}" ${aria?`aria-label="${aria}" title="${aria}"`:''}>${text}</button>`
const uid=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12)
const today=()=>key(new Date()),weekdays=['一','二','三','四','五','六','日']
const stamp=n=>new Date(n).toLocaleTimeString('zh-CN',{hour12:false})
const dateTitle=k=>k.slice(0,4)+'年'+Number(k.slice(5,7))+'月'+Number(k.slice(8))+'日'
const storageKey='paceloop:v1'
const empty=()=>({plan:defaults[0],plans:[],records:[],session:null,prefs:{voice:true,rate:1,count:true,keep:true,tone:'关闭',tickTone:'清脆',tickMode:'每秒'}})
let data=empty(),readOnly=false
try{
  const raw=localStorage.getItem(storageKey)
  if(raw)data=JSON.parse(raw)
  if(!validPlan(data.plan)||!Array.isArray(data.records)||!Array.isArray(data.plans)||!data.prefs)throw Error()
}catch{data=empty();readOnly=true;$('#storage').hidden=false}
function upgradePrefs(prefs){
  // Older versions used the phase tone for both cues.
  prefs.tickTone??=prefs.tone==='柔和'?'柔和':'清脆'
  prefs.tickMode??='每秒'
}
upgradePrefs(data.prefs)
let tab='timer',selected=today(),all=false,focus=false,complete=null,phaseList=[],lastCue='',notifyID,backup=null
const catalog=()=>[...library,...defaults,...data.plans]
function save(){
  if(readOnly)return false
  try{localStorage.setItem(storageKey,JSON.stringify(data));$('#storage').hidden=true;return true}
  catch{$('#storage').hidden=false;return false}
}
function notify(text){
  $('#toast').textContent=text;$('#toast').classList.add('on')
  clearTimeout(notifyID);notifyID=setTimeout(()=>$('#toast').classList.remove('on'),3000)
}
function modal(title,body){
  dialog.innerHTML=`<div class="sheet-title"><h2 id="modalTitle">${title}</h2>${btn('close',icon('x'),'round','关闭')}</div>${body}`
  if(!dialog.open)dialog.showModal()
  dialog.scrollTop=0
}
function confirmBox(title,copy,action,name){
  modal(title,`<p class="copy">${copy}</p><div class="row">${btn('close','取消','secondary grow')}${btn(action,name,'danger grow')}</div>`)
}
function navigate(page){
  tab=page;focus=false;dialog.close();render();window.scrollTo(0,0)
}
function render(){
  const items=[['timer','timer','训练'],['plans','layers','方案'],['history','calendar-days','记录'],['prefs','settings-2','设置']]
  document.body.classList.toggle('focus',focus)
  $('#top').innerHTML=`<div class="header"><button class="logo" data-do="nav:timer"><img src="./icon-180.png" alt="">PaceLoop</button>
  <nav>${items.map(([id,i,l])=>btn('nav:'+id,icon(i,19)+l,tab===id?'chosen':'')).join('')}</nav>
  <div class="voicebox">${data.session&&tab!=='timer'?btn('nav:timer',icon('timer',16)+'<span id="mini"></span>','mini'):''}${btn('voice',icon(data.prefs.voice?'volume-2':'volume-x',19)+'<span>语音'+(data.prefs.voice?'已开':'已关')+'</span>','audio '+(data.prefs.voice?'enabled':''),'切换语音播报')}</div></div>`
  view.innerHTML=({timer:home,history:historyPage,plans:plansPage,prefs:settings})[tab]()
  if(data.session)tick()
}
function dial(){
  const ticks=Array.from({length:60},(_,i)=>`<path transform="rotate(${6*i} 180 180)" d="M180 27v${i%5?5:11}" opacity="${i%5?.28:.73}"/>`).join('')
  return `<div class="dial"><svg viewBox="0 0 360 360" aria-hidden="true">
  <g stroke="currentColor" stroke-width="1.5">${ticks}</g>
  <circle class="trail" cx="180" cy="180" r="169"/>
  <circle id="arc" cx="180" cy="180" r="169" transform="rotate(-90 180 180)" stroke-dasharray="1061.858" stroke-dashoffset="0"/>
  <g id="pointer"><circle cx="180" cy="11" r="8" fill="var(--accent)"/><circle cx="180" cy="11" r="4" fill="#101514"/></g>
  </svg><div class="face"><span id="phaseLabel">${complete?'训练完成':'总时长'}</span><strong id="digits" class="${(complete?.seconds??duration(data.plan))>=3600?'long':''}">${clock(complete?complete.seconds:duration(data.plan))}</strong><span id="ringNote">${complete?'已计入训练记录':summary(data.plan)}</span></div></div>`
}
function summary(p){
  const reps=p.protocol==='bang'?'个循环':guide(p)?'次':'个动作'
  return p.rounds+' 回合 · '+(p.rounds*p.actions)+' '+reps
}
function home(){
  const s=data.session,p=s?.plan||data.plan,g=guide(p)
  const status=s?(s.since?'训练中':'已暂停'):complete?'已完成':'准备就绪'
  return `<div class="dashboard">
    <section class="panel stage">
      <div class="stageHead"><span class="status"><i></i>${status}</span>
      ${btn('focus',icon(focus?'minimize-2':'maximize-2',19),'round',focus?'退出专注模式':'专注模式')}</div>
      ${dial()}
      <div class="runbar">${btn(s?(s.since?'pause':'resume'):'start',icon(s?.since?'pause':'play',22)+(s?(s.since?'暂停训练':'继续训练'):complete?'再练一次':'开始训练'),'primary launch grow')}
      ${s?btn('stop',icon('square',18)+'结束','secondary end'):complete?btn('reset','返回','secondary end'):''}</div>
    </section>
    <div class="side">
    <section class="panel plan">
    <div class="line"><div class="planName">${s?`<h1>${esc(p.title)}</h1>`:btn('pick',esc(p.title)+icon('chevron-down',20),'titleBtn','切换训练方案')}</div>
    ${g?btn('guide:'+p.protocol,icon('circle-help',16)+'图文教程','link'):s?'':btn('edit',icon('pencil-line',16)+'编辑','link')}</div>
    ${s?progressPanel(p):config(p)}
    </section>
    ${complete?`<section class="panel week"><h2>本次训练 · ${lengthText(complete.seconds)}</h2>${btn('record:'+complete.id,icon('pencil-line')+'填写训练感受','secondary full')}</section>`:weekCard()}
    </div>
  </div>`
}
function config(p){
  const g=guide(p),tri=p.protocol==='bang',names=tri?['慢跑','中速跑','快速跑','回合数']:['运动时间',g?'间歇恢复':'动作间休息',g?'每回合次数':'每回合动作','训练回合']
  const values=tri?['00:30','00:20','00:10','3']: [clock(p.work),clock(p.rest),p.actions,p.rounds]
  const symbols=tri?['activity','audio-lines','zap','repeat-2']:['zap','coffee','layout-grid','repeat-2']
  return `<div class="metrics">${values.map((v,i)=>`<div><span>${icon(symbols[i],16)}${names[i]}</span><b>${v}</b></div>`).join('')}</div>
    ${p.content?`<p class="ellipsis">${esc(p.content)}</p>`:''}
    <div class="line between"><span>${icon('hourglass',16)}回合间休息</span><b>${p.rounds===1?'无':clock(p.roundRest)}</b></div>
    ${rhythm(p)}`
}
function rhythm(p){
  const all=phases(p)
  return `<div class="rhythm" aria-label="间歇时间分布">${all.map(x=>`<i class="${x.kind}" style="flex:${x.seconds}"></i>`).join('')}</div>`
}
function progressPanel(p){
  return `<div class="metrics"><div><span>当前回合</span><b id="round"></b></div><div><span>当前次数</span><b id="action"></b></div></div>
  <div class="line between"><span>接下来</span><b id="next"></b></div>
  <div class="line between"><span>总剩余</span><b id="left"></b></div>${rhythm(p)}`
}
function weekCard(){
  const st=stats(data.records)
  return `<section class="panel week"><div class="line"><h2>本周训练</h2>${btn('nav:history','训练日历'+icon('chevron-right',16),'link muted')}</div>
    <div class="weekdays">${weekdays.map((n,i)=>{
      const d=shift(date(st.monday),i),k=key(d)
      return btn('day:'+k,`<small>${n}</small><span>${d.getDate()}</span>`,(k===today()?'today ':'')+(st.days.has(k)?'marked':''),k)
    }).join('')}</div>
    <div class="weekFoot">${icon('flame',16)} 连续训练 <b>${st.streak}</b> 天 <span></span> 本周 <b>${lengthText(st.week)}</b></div>
  </section>`
}
function planRow(p,custom=false){
  return `<div class="planRow">${btn('use:'+p.id,`<span><b>${esc(p.title)}</b><small>${summary(p)} · ${clock(duration(p))}</small></span>${icon('chevron-right',18)}`,'rowChoose')}
  ${custom?btn('removePlan:'+p.id,icon('trash-2',17),'round','删除方案'):''}</div>`
}
function plansPage(){
  return `<div class="line pageHead"><h1>训练方案</h1>${btn('new',icon('plus',17)+'新建方案','pill')}</div>
  <h2 class="sectionName">HIIT 训练方法 <small>5 套图文教程</small></h2>
  <div class="library">${library.map(p=>{
    const g=guide(p)
    return `<article class="panel method" style="--tint:${g.color}"><div class="line"><span class="tag">${g.sport}</span><span class="muted">${g.level}</span></div>
      <h2>${p.title}</h2><p>${g.pattern}</p>${chart(p)}
      <div class="line"><strong>${clock(duration(p))}</strong>${btn('guide:'+p.id,'图文教程'+icon('chevron-right',16),'link')}</div>
      ${btn('use:'+p.id,'使用方案','secondary full')}</article>`
  }).join('')}</div>
  <h2 class="sectionName">日常训练与自定义</h2><div class="panel inset">${defaults.map(p=>planRow(p)).join('')}${data.plans.map(p=>planRow(p,true)).join('')}</div>`
}
function chart(p) {
  const list=phases(p),total=duration(p),height={work:43,mid:28,slow:14,rest:9,roundRest:6}
  let x=0
  return `<svg role="img" aria-label="${guide(p).pattern}，柱高表示相对强度，宽度表示时长" class="chart" viewBox="0 0 320 50" preserveAspectRatio="none">${list.map(t=>{
    const w=t.seconds/total*320, h=height[t.kind], from=x;x+=w
    return `<rect x="${from}" y="${48-h}" width="${Math.max(w-.8,.8)}" height="${h}" rx="1" fill="${t.kind==='work'?'var(--tint)':t.kind==='mid'?'#98a6b5':'#596471'}"/>`
  }).join('')}</svg>`
}
function tutorial(p){
  const g=guide(p)
  modal(p.title,`<article class="lesson" style="--tint:${g.color}">
    <div class="line"><b class="tag">${g.sport} · ${g.level}</b><b>主训练 ${clock(duration(p))}</b></div>
    ${drill(p)}<figure>${chart(p)}<figcaption>${g.pattern}<br><small>横向表示时间，柱高表示相对强度</small></figcaption></figure>
    <p>${g.intro}</p>
    <div class="steps">${g.steps.map((s,i)=>`<div><b>0${i+1}</b><p>${s}</p></div>`).join('')}</div>
    <aside>计时只含主训练。请另做 5–10 分钟热身及放松，按个人能力调整。身体不适时停止训练。<a href="https://www.heart.org/en/healthy-living/exercise-and-physical-activity/fitness-basics/warm-up-cool-down" target="_blank" rel="noopener noreferrer">热身与放松指南</a></aside>
    <a class="source" target="_blank" rel="noopener noreferrer" href="${g.url}">查看来源 · ${g.source} ↗</a>
    ${data.session?'':btn('use:'+p.id,'使用这个方案','primary full')}
    </article>`)
}

function historyPage(){
  const st=stats(data.records),d=date(selected)
  const metric=(name,n)=>`<div><small>${name}</small><b>${n}</b></div>`
  const list=k=>{
    const rows=st.days.get(k)||[]
    return `<section class="dayList"><div class="line"><h2>${dateTitle(k)}</h2><small>${rows.length} 次 · ${lengthText(rows.reduce((s,r)=>s+r.seconds,0))}</small></div>
    ${rows.length?rows.map(r=>btn('record:'+r.id,`<div class="line"><b>${esc(r.plan.title)}</b><strong>${lengthText(r.seconds)} ›</strong></div>
    <small>${key(new Date(r.start))!==k?key(new Date(r.start))+' ':''}${stamp(r.start)} – ${stamp(r.end)} · ${r.seconds===duration(r.plan)?'已完成':'提前结束'}</small>
    <p>${esc(r.note||r.plan.content||guide(r.plan)?.pattern||summary(r.plan))}</p>`,'panel entry')).join(''):`<div class="panel blank">${icon('calendar-check-2',34)}<b>当天没有训练记录</b><p>完成训练后会自动保存，也可在提前结束时选择保存。</p>${btn('nav:timer','去训练'+icon('arrow-right',16),'link')}</div>`}</section>`
  }
  return `<div class="line pageHead"><h1>训练记录</h1>${btn('all',icon(all?'calendar-days':'list',16)+(all?'按日查看':'全部记录'),'pill')}</div>
    <div class="panel totals">${metric('训练天数',st.days.size)}${metric('训练次数',data.records.length)}${metric('累计时长',lengthText(st.total))}${metric('连续打卡',st.streak+' 天')}${metric('本周时长',lengthText(st.week))}${metric('本月时长',lengthText(st.monthly))}</div>
    ${all?`<div class="archive">${st.days.size?[...st.days.keys()].sort().reverse().map(list).join(''):list(today())}</div>`:
    `<div class="history"><section class="panel calendar"><div class="line"><h2>${d.getFullYear()} 年 ${d.getMonth()+1} 月</h2><div class="row">${btn('day:'+today(),'今天','link')}${btn('month:-1',icon('chevron-left',17),'round','上个月')}${btn('month:1',icon('chevron-right',17),'round','下个月')}</div></div>
    <div class="grid7">${weekdays.map(n=>`<small>${n}</small>`).join('')}${month(d).map(k=>k?btn('day:'+k,date(k).getDate(),[k===today()?'today':'',k===selected?'current':'',st.days.has(k)?'marked':''].join(' '),k+'，'+(st.days.get(k)||[]).length+' 次训练'):'<span></span>').join('')}</div>
    <small class="legend">有训练记录</small></section>${list(selected)}</div>`}`
}
function detail(r){
  const p=r.plan,work=workTime(r),g=guide(p)
  const times=[['开始',key(new Date(r.start))+' '+stamp(r.start)],['结束',key(new Date(r.end))+' '+stamp(r.end)],['计时时长',lengthText(r.seconds)],['运动 / 恢复',lengthText(work)+' / '+lengthText(r.seconds-work)],['计划',g?.pattern||summary(p)],['回合间休息',lengthText(p.roundRest)]]
  if(!g)times.splice(5,0,['运动 / 动作间休息',clock(p.work)+' / '+clock(p.rest)])
  modal('训练详情',`<form id="detail" data-id="${r.id}"><div class="line"><h2>${esc(p.title)}</h2><small>${r.seconds===duration(p)?'已完成':'提前结束'}</small></div>
    <div class="notes">${times.map(([k,v])=>`<div class="line"><small>${k}</small><span>${v}</span></div>`).join('')}</div>
    ${p.content?`<p>${esc(p.content)}</p>`:''}
    <label class="field">训练备注<textarea name="note" maxlength="1000" rows="3" placeholder="记录动作、组数或感受">${esc(r.note)}</textarea></label>
    <div class="row">${btn('delete:'+r.id,icon('trash-2',18)+'删除','danger')}<button class="primary grow">保存备注</button></div></form>`)
}
function editor(p,saveAs=false){
  const number=(k)=>`<label class="number"><span>${labels[k]}</span><div>${btn('step:-1',icon('minus',15),'','减少'+labels[k])}<input aria-label="${labels[k]}" name="${k}" min="${ranges[k][0]}" max="${ranges[k][1]}" type="number" inputmode="numeric" required value="${p[k]}"><small>${['rounds','actions'].includes(k)?'次':'秒'}</small>${btn('step:1',icon('plus',15),'','增加'+labels[k])}</div></label>`
  modal(saveAs?'新建方案':'编辑训练',`<form id="editor">
    <label class="field">训练名称<input required name="title" value="${esc(p.title)}" maxlength="40" placeholder="输入方案名称"></label>
    <label class="field">动作名称（选填）<textarea rows="2" name="content" maxlength="500" placeholder="用顿号分隔，例如深蹲、开合跳，按顺序播报">${esc(p.content)}</textarea></label>
    ${Object.keys(labels).map(number).join('')}
    <div class="line estimate"><span>总时长</span><strong id="estimate">${clock(duration(p))}</strong></div>
    <label class="check"><input type="checkbox" name="custom" ${saveAs?'checked':''}>另存为我的方案</label>
    <button class="primary full">保存并使用</button></form>`)
}
function formPlan(form){
  const f=new FormData(form)
  const p={id:'current',title:f.get('title').trim(),content:f.get('content').trim()}
  for(const k in ranges)p[k]=Number(f.get(k))
  return p
}
function settings(){
  const p=data.prefs
  const toggle=(k,text)=>`<label class="setting">${text}<input type="checkbox" role="switch" name="${k}" ${p[k]?'checked':''}></label>`
  const select=(k,text,items)=>`<label class="setting">${text}<select name="${k}">${items.map(x=>`<option value="${x}" ${p[k]===x?'selected':''}>${x}${k==='rate'?'×':''}</option>`).join('')}</select></label>`
  return `<div class="line pageHead"><h1>设置</h1></div><div class="settings">
  <section class="panel inset"><div class="line"><h2>训练提醒</h2>${btn('try',icon('circle-play',17)+'试听','link')}</div>
    ${toggle('voice','中文语音播报')}${toggle('count','语音倒数 3、2、1')}${select('rate','播报语速',[.8,1,1.2,1.4])}${select('tone','阶段切换音',['关闭','柔和','清脆'])}
    ${select('tickTone','读秒音效',['清脆','柔和','关闭'])}
    ${p.tickTone==='关闭'?'':select('tickMode','读秒时机',['每秒','最后 3 秒'])}
    <p class="hint">读秒音效与语音独立。选“每秒”后，运动和休息期间都会响，暂停时停止。</p>
    ${toggle('keep','训练时请求屏幕常亮')}
    <p class="hint">${navigator.wakeLock?'设备可能因低电量等原因关闭常亮。':'当前地址或浏览器不支持常亮，请手动保持亮屏。'}请将页面保持在前台，锁屏后语音可能中断。语音由设备的浏览器提供。</p>
  </section>
  <section class="panel inset"><h2>数据与备份</h2><p class="hint">已保存 ${data.records.length} 条记录和 ${data.plans.length} 个自定义方案。数据仅保存在此浏览器和网址下，清理浏览器、换设备或更换地址前请先导出。</p>
    ${btn('export',icon('download',18)+'导出备份','secondary full')}
    ${btn('import',icon('upload',18)+'导入备份','secondary full')}
    <input hidden id="file" type="file" accept=".json,application/json">
    <p class="hint">导入仅合并新记录和新方案，保留已有内容。备份文件含个人备注，请妥善保管。</p>
    <h2>添加到 iPhone 主屏幕</h2><p class="hint">在 Safari 中打开此网址，点分享，选择“添加到主屏幕”。局域网试用时请保持 Mac 和服务在线。</p>
  </section></div>`
}
async function importBackup(file){
  if(!file)return
  try{
    if(file.size>12*1024*1024)throw Error()
    const b=JSON.parse(await file.text())
    if(!validateBackup(b))throw Error()
    backup=b
    const n=merge(data.records,b.records).length-data.records.length,m=merge(data.plans,b.plans).length-data.plans.length
    if(!n&&!m)return notify('备份中没有新内容')
    modal('导入备份',`<p>将新增 ${n} 条训练记录和 ${m} 个方案，已有内容保持不变。</p><div class="row">${btn('close','取消','secondary grow')}${btn('merge','合并导入','primary grow')}</div>`)
  }catch{notify('无法识别此备份，现有记录未改动')}
}
function exportBackup(){
  const blob=new Blob([JSON.stringify({format:'PaceLoop-Web-1',plans:data.plans,records:data.records})],{type:'application/json'})
  const link=document.createElement('a')
  link.href=URL.createObjectURL(blob);link.download='PaceLoop-'+today()+'.json'
  document.body.append(link);link.click();link.remove()
  setTimeout(()=>URL.revokeObjectURL(link.href),60000)
}

function finish(now,discard=false){
  const s=data.session
  if(!s)return
  const result=discard?null:record(s,now)
  data.session=null;complete=result;focus=false
  if(result){
    data.records=merge(data.records,[result]).sort((a,b)=>b.end-a.end)
    selected=key(new Date(result.end));all=false
  }
  save();awake(false);stopVoice()
  if(result)cue(result.seconds===duration(result.plan)?'训练完成':'训练结束',data.prefs,notify)
  if(tab==='timer')dialog.close()
  render()
}
function countdown(remaining){
  const word=data.prefs.count&&remaining<=3?['','一','二','三'][remaining]:''
  cue(word,data.prefs,notify,{remaining,stage:false})
}
let previewTimers=[]
function cancelPreview(){
  if(!previewTimers.length)return
  previewTimers.forEach(clearTimeout)
  previewTimers=[]
  stopVoice()
}
function preview(){
  if(data.session?.since)return notify('请先暂停训练再试听')
  const p=data.prefs
  if(!p.voice&&p.tickTone==='关闭'&&p.tone==='关闭')return notify('请先开启语音或音效')
  prime()
  const first=p.tickMode==='每秒'&&p.tickTone!=='关闭'?4:3
  countdown(first)
  for(let n=first-1;n>=1;n--){
    previewTimers.push(setTimeout(()=>countdown(n),(first-n)*1000))
  }
  previewTimers.push(setTimeout(()=>{
    previewTimers=[]
    cue('开始训练',p,notify)
  },first*1000))
}
function tick(){
  const s=data.session
  if(!s)return
  const now=Date.now(),state=snapshot(s,phaseList,now)
  if(state.done)return finish(now)
  const {phase:f,next,remaining,total,ratio}=state
  const tag=s.id+':'+state.i+':'+remaining
  if(s.since&&lastCue!==tag){
    lastCue=tag
    if(remaining===f.seconds){
      const work=f.kind==='work'&&s.plan.protocol!=='bang'
      const available=remaining-(data.prefs.count?3:0)
      const name=f.name==='运动'?'开始':f.name
      const speech=available<3?(work?'开始':f.name):work?`第${f.round}回合，第${f.action}个，${name}`:`${name}，${remaining}秒`
      cue(speech,data.prefs,notify,{remaining})
    }else countdown(remaining)
  }
  if(tab!=='timer'){if($('#mini'))$('#mini').textContent=clock(total);return}
  const set=(id,t)=>{const el=$('#'+id);if(el&&el.textContent!==String(t))el.textContent=t}
  $('#digits').classList.toggle('long',remaining>=3600);set('digits',clock(remaining));set('phaseLabel',f.name)
  set('ringNote',`第 ${f.round} / ${s.plan.rounds} 回合 · 第 ${f.action} 次`)
  set('round',f.round+' / '+s.plan.rounds);set('action',f.action+' / '+s.plan.actions)
  set('next',next?next.name+' '+clock(next.seconds):'训练完成');set('left',clock(total))
  $('.stage').dataset.kind=f.kind
  $('#arc').style.strokeDashoffset=(1-ratio)*1061.858
  $('#pointer').setAttribute('transform',`rotate(${ratio*360} 180 180)`)
}
function pause(){
  const s=data.session,now=Date.now()
  if(!s?.since)return
  s.acc=elapsed(s,now)
  if(s.acc>=duration(s.plan)*1000)return finish(now)
  s.since=null;stopVoice();awake(false);save();render()
}
function begin(resume){
  prime()
  const now=Date.now()
  if(resume){
    if(!data.session||data.session.since)return
    data.session.since=now;cue('继续训练',data.prefs,notify)
  }else{
    if(data.session)return
    complete=null;lastCue=''
    data.session={id:uid(),plan:{...data.plan},start:now,since:now,acc:0}
    phaseList=phases(data.plan)
  }
  save();awake(data.prefs.keep);render()
}
function choose(p){
  data.plan=p;complete=null;save();navigate('timer')
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-do]')
  if(!b)return
  const [op,id]=b.dataset.do.split(':')
  cancelPreview()
  if(data.session&&['edit','new','use','pick'].includes(op))return notify('请先结束当前训练')
  switch(op){
    case 'nav':return navigate(id)
    case 'close':return dialog.close()
    case 'focus':focus=!focus;return navigateFocus()
    case 'voice':
      data.prefs.voice=!data.prefs.voice;stopVoice()
      if(data.prefs.voice){prime();cue('语音已开启',data.prefs,notify)}
      save();return render()
    case 'start':return begin(false)
    case 'pause':return pause()
    case 'resume':return begin(true)
    case 'reset':complete=null;return render()
    case 'stop':
      pause()
      if(!data.session)return
      return modal('结束训练？',`<p>已练 ${clock(Math.floor(data.session.acc/1000))}，暂停时间不计入训练。</p>
        ${data.session.acc>=1000?btn('finish','保存已练时长并结束','primary full'):''}
        ${btn('discard','不保存并结束','danger full')}${btn('close','取消，保持暂停','secondary full')}`)
    case 'finish':return finish(Date.now())
    case 'discard':return finish(Date.now(),true)
    case 'pick':return modal('切换训练方案',`<div class="choices">${catalog().map(p=>planRow(p)).join('')}</div>${btn('nav:plans','查看全部图文教程','link full')}`)
    case 'guide':return tutorial(library.find(p=>p.id===id))
    case 'use':return choose(catalog().find(p=>p.id===id))
    case 'edit':return editor(data.plan)
    case 'new':return editor({...defaults[0],title:''},true)
    case 'step':{
      const input=b.parentElement.querySelector('input')
      if(id==='1')input.stepUp();else input.stepDown()
      input.dispatchEvent(new Event('input',{bubbles:true}));return
    }
    case 'removePlan':return confirmBox('删除方案？','已经保存的训练记录不受影响。','drop:'+id,'删除')
    case 'drop':data.plans=data.plans.filter(p=>p.id!==id);break
    case 'day':selected=id;all=false;if(tab!=='history')return navigate('history');return render()
    case 'month':{
      const d=date(selected),first=key(new Date(d.getFullYear(),d.getMonth()+Number(id),1,12))
      const prefix=first.slice(0,7)
      selected=today().startsWith(prefix)?today():[...stats(data.records).days.keys()].filter(k=>k.startsWith(prefix)).sort().pop()||first
      return render()
    }
    case 'all':all=!all;render();return window.scrollTo(0,0)
    case 'record':return detail(data.records.find(r=>r.id===id))
    case 'delete':return confirmBox('删除这条记录？','删除后，训练统计也会更新。','erase:'+id,'删除记录')
    case 'erase':data.records=data.records.filter(r=>r.id!==id);if(complete?.id===id)complete=null;break
    case 'try':return preview()
    case 'export':return exportBackup()
    case 'import':return $('#file').click()
    case 'merge':{
      const previous=data
      data={...data,records:merge(data.records,backup.records).sort((a,b)=>b.end-a.end),plans:merge(data.plans,backup.plans)}
      if(!save()){data=previous;notify('空间不足或无法保存，导入已取消')}
      else notify('已合并备份')
      backup=null;dialog.close();return render()
    }
    default:return
  }
  save();dialog.close();render()
})
function navigateFocus(){
  render();window.scrollTo(0,0)
}
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&focus&&!dialog.open){focus=false;render()}
})
dialog.addEventListener('input',e=>{
  if(e.target.form?.id==='editor')$('#estimate').textContent=clock(duration(formPlan(e.target.form)))
})
dialog.addEventListener('submit',e=>{
  e.preventDefault()
  const f=e.target
  if(f.id==='editor'){
    const p=formPlan(f)
    if(!validPlan(p)){f.elements.title.value='';f.elements.title.reportValidity();return}
    if(f.elements.custom.checked){p.id=uid();data.plans.push(p)}
    choose(p)
  }else if(f.id==='detail'){
    const r=data.records.find(x=>x.id===f.dataset.id)
    if(r)r.note=f.elements.note.value.trim()
    save();dialog.close();render()
  }
})
view.addEventListener('change',e=>{
  const el=e.target
  if(el.id==='file'){importBackup(el.files[0]);el.value='';return}
  if(tab!=='prefs'||!Object.hasOwn(data.prefs,el.name))return
  cancelPreview()
  if(el.name==='tickTone'||el.name==='tone')prime()
  data.prefs[el.name]=el.type==='checkbox'?el.checked:el.name==='rate'?Number(el.value):el.value
  if(!data.prefs.voice)stopVoice()
  awake(!!data.session?.since&&data.prefs.keep);save();render()
})
let lastDay=today()
function checkDay(){
  const day=today()
  if(day===lastDay)return
  if(selected===lastDay)selected=day
  lastDay=day
  if(!dialog.open)render()
}
setInterval(checkDay,15000)
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){cancelPreview();stopVoice();return}
  checkDay();tick();awake(!!data.session?.since&&data.prefs.keep)
})
window.addEventListener('storage',e=>{
  if(e.key!==storageKey||!e.newValue)return
  const latest=JSON.parse(e.newValue)
  data=latest;upgradePrefs(data.prefs);complete=null;phaseList=data.session?phases(data.session.plan):[]
  if(!dialog.open)render()
})
if(data.session)phaseList=phases(data.session.plan)
render()
if(data.session?.since)awake(data.prefs.keep)
// Align the next update with the workout clock so the tick and digits change together.
function updateClock(){
  const s=data.session
  if(s?.since)tick()
  const untilSecond=s?.since ? 1000-elapsed(s,Date.now())%1000 : 100
  setTimeout(updateClock,Math.min(100,untilSecond))
}
updateClock()
if(window.isSecureContext&&'serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{})

// The three poses below illustrate relative speeds, not a prescription of biomechanics.
function pose(kind,level){
  const bike=kind==='bike',body=level===2?'var(--tint)':level===1?'#c3cdd6':'#97a6b1'
  const runner=[
    'M39 33 28 47 16 40M39 33 51 44 61 35M35 52 26 71 16 78 11 77M35 52 46 65 51 82 58 82',
    'M42 32 29 45 16 38M42 32 53 43 64 30M35 51 27 68 12 65 8 60M35 51 52 63 50 82 57 82',
    'M47 33 30 36 19 49M47 33 57 47 69 33M35 52 23 70 7 68 5 62M35 52 57 54 62 73 69 74'
  ]
  const lean=[39,42,47][level],shoulder=level===2?'54 36':'48 28'
  return `<svg viewBox="0 0 90 90" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round" fill="none">
    <path d="M5 86H85" stroke="#4f5b62" stroke-width="1.5"/>
    ${level>0?`<path d="M6 29H23 M14 23H28 ${level===2?'M9 17H32':''}" stroke="var(--tint)" stroke-width="2" opacity=".6"/>`:''}
    ${bike?`<g stroke="#738189" stroke-width="2.8"><circle cx="19" cy="69" r="15"/><circle cx="72" cy="69" r="15"/>
      <path d="M19 69 32 48 44 69H19M44 69 65 49H32L29 43H23H36M72 69 63 42H73"/><circle cx="44" cy="69" r="3"/></g>
      <g stroke="${body}"><circle cx="${level===2?63:55}" cy="${level===2?24:16}" r="5.6" fill="${body}"/>
      <path d="M31 42 L${shoulder}" stroke-width="9"/>
      <path d="M${shoulder} 57 45 71 41M32 42 50 52 47 66 54 66M32 42 37 60 39 75 45 75" stroke-width="4.3"/></g>`:
    `<g stroke="${body}"><circle cx="${lean+3}" cy="19" r="6.1" fill="${body}"/>
      <path d="M35 52L${lean} 32" stroke-width="10"/><path d="${runner[level]}" stroke-width="5.7"/></g>`}
  </svg>`
}
function drill(p){
  const g=guide(p)
  const isRun=['bang','norway'].includes(p.id)
  const seq=p.id==='bang'?[0,1,2]:[2,0]
  const times=p.id==='bang'?[30,20,10]:[p.work,p.rest]
  return `<div class="drill">${seq.map((l,i)=>`<div>${pose(isRun?'run':'bike',l)}<strong>${g.pace[i]}</strong><small>${lengthText(times[i])}</small></div>`).join(icon('arrow-right',16))}</div>`
}
