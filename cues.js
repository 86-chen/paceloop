let ctx,lock,voice,failed=false
export function prime() {
  try{
    ctx ||= new (window.AudioContext||window.webkitAudioContext)()
    if(ctx.state!=='running')ctx.resume().catch(()=>{})
  }catch{}
}
export function stopVoice(){
  if('speechSynthesis' in window)speechSynthesis.cancel()
}
function ping(freq,volume=.13) {
  if(!ctx)return
  const o=ctx.createOscillator(),v=ctx.createGain(), t=ctx.currentTime
  o.frequency.value=freq
  v.gain.setValueAtTime(.001,t)
  v.gain.exponentialRampToValueAtTime(volume,t+.012)
  v.gain.exponentialRampToValueAtTime(.001,t+.19)
  o.connect(v).connect(ctx.destination)
  o.start();o.stop(t+.2)
}
// A short downward pitch sweep makes a dry click that leaves room for speech.
function tickSound(soft){
  if(!ctx)return
  const t=ctx.currentTime, o=ctx.createOscillator(), v=ctx.createGain()
  o.type=soft?'sine':'triangle'
  o.frequency.setValueAtTime(soft?1050:1780,t)
  o.frequency.exponentialRampToValueAtTime(soft?480:820,t+.032)
  v.gain.setValueAtTime(0,t)
  v.gain.linearRampToValueAtTime(soft ? .105 : .19,t+.002)
  v.gain.exponentialRampToValueAtTime(.0001,t+.072)
  o.connect(v).connect(ctx.destination)
  o.start(t);o.stop(t+.075)
}
// Use only one sound when the first second coincides with a phase change.
export function cue(text,prefs,notify,{remaining=0,stage=true}={}){
  if(document.hidden)return
  const short=remaining>0&&!stage
  const tick=remaining>0 && prefs.tickTone!=='关闭' && (remaining<=3||prefs.tickMode==='每秒')
  const phaseTone=stage&&prefs.tone!=='关闭'
  const freq=prefs.tone==='柔和'?540:890
  if(phaseTone)ping(freq)
  else if(tick)tickSound(prefs.tickTone==='柔和')
  if(!text||!prefs.voice)return
  function fallback(){
    if(!failed)notify('中文语音不可用，请检查设备语音设置')
    failed=true
    if(!tick&&!phaseTone&&stage)ping(freq)
  }
  if(!('speechSynthesis' in window))return fallback()
  stopVoice()
  voice=new SpeechSynthesisUtterance(text)
  voice.lang='zh-CN';voice.rate=short?Math.max(prefs.rate,1):prefs.rate
  const voices=speechSynthesis.getVoices()
  const match=voices.find(v=>/^zh[-_]CN/i.test(v.lang)&&v.localService)||voices.find(v=>/^zh[-_]CN/i.test(v.lang))
  if(match)voice.voice=match
  voice.onerror=e=>{if(!['canceled','interrupted'].includes(e.error))fallback()}
  voice.onstart=()=>{failed=false}
  speechSynthesis.speak(voice)
}
let wanted=false
export async function awake(enable){
  wanted=enable
  if(!enable){if(lock)await lock.release().catch(()=>{}); lock=null;return}
  if(lock||document.hidden||!navigator.wakeLock)return
  try{
    const request=await navigator.wakeLock.request('screen')
    if(!wanted)return request.release()
    lock=request
    request.addEventListener('release',()=>{if(lock===request)lock=null})
  }catch{}
}
