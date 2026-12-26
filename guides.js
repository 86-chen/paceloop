// Timings cover the interval block only. No trailing recovery after the final effort.
export const guides = {
  tabata: {
    title:'Tabata 20/10',sport:'功率自行车',level:'高强度',color:'#b4f767',
    timing:[20,10,8,1,0], pace:['快速踩踏','休息'], pattern:'20 秒快踩 · 10 秒休息 × 8',
    source:'Tabata 等 · 1996', url:'https://pubmed.ncbi.nlm.nih.gov/8897392/',
    intro:'原研究采用功率自行车，做 7 至 8 次极高强度间歇。这里选 8 次，最后一次快踩结束即停表，所以比含末尾休息的 4 分钟少 10 秒。',
    steps:['热身后坐稳，先以轻阻力找到顺畅的踩踏节奏。','每次快踩 20 秒，保持上身稳定。原研究强度很高，初次体验只跟节奏，不追求力竭。','两次快踩之间休息 10 秒。第 8 次结束后，降低阻力，轻松骑行放松。']
  },
  norway:{
    title:'挪威 4×4',sport:'跑步 / 上坡快走',level:'耐力进阶',color:'#89caff',
    timing:[240,180,4,1,0],pace:['快跑','慢走恢复'],pattern:'4 分钟快跑 · 3 分钟慢走 × 4',
    source:'挪威科技大学 CERG · 含示范视频',url:'https://www.ntnu.edu/cerg/advice',
    intro:'每次快跑持续 4 分钟，两次之间主动恢复 3 分钟。主训练 25 分钟，加上单独的热身 10 分钟和放松 5 分钟，共 40 分钟。',
    steps:['平路慢跑或上坡快走热身 10 分钟，逐渐提高速度。','用能持续 4 分钟的速度跑。CERG 的训练强度参考为每段后半程达到最大心率的 85% 至 95%，无需起步冲刺。','走路或慢跑 3 分钟，待呼吸缓和再提速。完成第 4 次后慢走放松 5 分钟。']
  },
  little:{
    title:'Little 60/75',sport:'功率自行车',level:'进阶',color:'#ffc071',
    timing:[60,75,10,1,0],pace:['快速骑行','轻松骑行'],pattern:'60 秒快骑 · 75 秒轻骑 × 10',
    source:'Little、Gibala 等 · 2010',url:'https://pubmed.ncbi.nlm.nih.gov/20100740/',
    intro:'研究采用 8 至 12 次间歇，这里选 10 次。原实验用递增负荷测试所得的峰值功率设定强度，网页只复现时间结构。',
    steps:['调好座椅和阻力，先轻松骑行热身。','保持坐姿和稳定踏频，用能持续整分钟的高强度快骑 60 秒。','减小阻力轻骑 75 秒，共做 10 次快骑。若动作开始变形，降低负荷或提前结束。']
  },
  bang:{
    title:'10‑20‑30 变速跑',sport:'跑步',level:'进阶',color:'#c4a5ff',
    timing:[60,0,5,3,120],pace:['慢跑','中速跑','快速跑'],pattern:'慢 30 秒 · 中 20 秒 · 快 10 秒',
    source:'Gunnarsson 与 Bangsbo · 2012',url:'https://pubmed.ncbi.nlm.nih.gov/22556401/',
    intro:'名称和实际顺序相反。原研究有 3 或 4 组，这里选 3 组。每组连续做 5 个一分钟循环，组间恢复 2 分钟。',
    steps:['在平坦、无车辆的路段热身，先慢跑 30 秒。','随后用中等速度跑 20 秒，再快速跑 10 秒。平稳加速，注意前方空间。','直接回到慢跑，连续做 5 遍。走动恢复 2 分钟后进入下一组，完成第 3 组后放松。']
  },
  ronn:{
    title:'Rønnestad 30/15',sport:'功率自行车',level:'高阶骑手',color:'#ff997f',
    timing:[30,15,13,3,180],pace:['高强度骑行','轻骑恢复'],pattern:'30 秒快骑 · 15 秒轻骑 × 13 × 3',
    source:'Rønnestad 等 · 2020',url:'https://pubmed.ncbi.nlm.nih.gov/31977120/',
    intro:'研究对象为精英自行车手。每组有 13 次高强度骑行，组内短恢复，组间长恢复。仅适合已有系统训练基础的骑手。',
    steps:['充分热身，选择能稳定重复的阻力与踏频，避免第一段就耗尽体力。','快骑 30 秒，轻骑 15 秒。第 13 次快骑结束后直接进入组间恢复。','每组之间低强度骑行 3 分钟，共做 3 组。最后一组后逐渐降速放松。']
  }
}
export const library=Object.entries(guides).map(([id,g])=>{
  const [work,rest,actions,rounds,roundRest]=g.timing
  return {id,title:g.title,work,rest,actions,rounds,roundRest,content:'',protocol:id}
})
export function guide(p){
  const g=Object.hasOwn(guides,p.protocol)?guides[p.protocol]:null
  return g && g.timing.every((n,i)=>n===[p.work,p.rest,p.actions,p.rounds,p.roundRest][i])?g:null
}
