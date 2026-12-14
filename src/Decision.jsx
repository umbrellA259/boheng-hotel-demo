import {useState} from 'react'
import {ArrowRight,ArrowUpRight,Calculator,ChevronRight,SlidersHorizontal,RotateCcw,ChartNoAxesCombined,ShieldAlert,CircleCheck,Info,TriangleAlert,LockKeyhole,TrendingUp} from 'lucide-react'
import {valid,money,amountText,gateStatus,signed,names,keys,colors,advice,calculate,monthText,numeric,payments} from './engine.mjs'
import {Facade} from './Facade.jsx'
import {Button,Badge,Panel,Table,Plan,Tabs,Link,Empty,Note,Stats,Modal,Field,FormRow,fieldsFor,useApp} from './ui.jsx'
export function Comparison({simple}){
  const {data,result,open,go}=useApp()
  return <Panel title="方案对比" extra={simple?<Link onClick={()=>go('plans')}>方案明细</Link>:<span className="muted">单位为万元</span>} className="compare">
    <Table headers={simple?['方案','总投入','较 A 净现值','较 B 净现值','较 A 回收','最低现金']:['方案','总投入','较 A 净现值','较 B 净现值','较 A 回收','较 B 回收','最低现金','预算余量','']} align="lrrrrrrrl">
      {keys.map(key=>{const plan=data.plans[key],row=result[key],pair=result[key+'A'],preferred=result.order[0]===key;return <tr className={'linked '+(preferred?'pref':'')} key={key} onClick={()=>open('plan',key)}>
        <td><Plan code={key}/></td><td>{money(plan.cost)}</td><td className={pair?.npv>0?'pos':''}>{pair?signed(pair.npv):'基线'}</td>
        <td className={key==='C'&&valid(result.CB.npv)?(result.CB.npv<0?'neg':'pos'):''}>{key==='B'?'对照':key==='C'?signed(result.CB.npv):valid(result.BA.npv)?signed(-result.BA.npv):'待核'}</td>
        <td>{pair?monthText(pair.payback):'—'}</td>{!simple&&<td>{key==='C'?monthText(result.CB.payback):'—'}</td>}<td className={row.gap>0?'neg':''}>{money(row.low)}</td>{!simple&&<><td>{valid(row.over)?money(-row.over):'待核'}</td><td><Link onClick={event=>{event.stopPropagation();open('plan',key)}}>查看</Link></td></>}
      </tr>})}
    </Table>
    <div className="panel-foot"><Info size={14}/>{simple?'金额单位为万元，按同一持有期比较。点击方案可查看测算依据。':'净现值按月末折现，回收按累计差额回正且不再转负的月份计算。'}</div>
  </Panel>
}
export function FlowChart({detail=false}){
  const {data,result,go}=useApp()
  const [metric,setMetric]=useState('totals')
  const [hover,setHover]=useState(null)
  const lineKeys=keys.filter(key=>result.length && result[key][metric].every(valid))
  const floor=metric==='balances' && valid(data.floor) ? data.floor : null
  const raw=[0,...lineKeys.flatMap(key=>result[key][metric]),floor??0]
  const rough=(Math.max(...raw)-Math.min(...raw))/4 || 1
  const factor=10**Math.floor(Math.log10(rough))
  const step=[1,2,2.5,5,10].find(mult=>mult*factor>=rough)*factor
  const high=Math.ceil(Math.max(...raw)/step)*step, low=Math.floor(Math.min(...raw)/step)*step
  const ticks=Array.from({length:Math.round((high-low)/step)+1},(_,index)=>high-index*step)
  const width=detail?960:670,height=detail?225:179,left=42,top=14,bottom=height-28,right=width-20
  const xPos=month=>left+month*(right-left)/(result.length||1)
  const yPos=amount=>bottom-(amount-low)*(bottom-top)/(high-low||1)
  const points=key=>result[key][metric].map((amount,month)=>xPos(month)+','+yPos(amount)).join(' ')
  const index=Math.min(hover??result.length,result.length)
  const labels=Array.from(new Set(Array.from({length:Math.min(result.length,8)+1},(_,tick)=>Math.round(tick*result.length/Math.min(result.length||1,8)))))
  return <Panel title="现金走势" className="chart" extra={<Tabs items={[["totals","累计净现金"],["balances","可用余额"]]} value={metric} onChange={setMetric}/>}>
    <div className="legend"><span>万元</span>{lineKeys.map(key=><span key={key}><i style={{background:colors[key]}}/>{key} {names[key]}</span>)}{valid(floor)&&<span className="neg">底线 {money(floor)}</span>}</div>
    {lineKeys.length?<div className="graph" onMouseLeave={()=>setHover(null)} onMouseMove={event=>{const rect=event.currentTarget.getBoundingClientRect();setHover(Math.max(0,Math.min(result.length,Math.round(((event.clientX-rect.left)/rect.width*width-left)/(right-left)*result.length))))}}>
    <svg viewBox={'0 0 '+width+' '+height} role="img" aria-label="三方案月度现金折线图">
      {ticks.map(tick=><g key={tick}><text x={left-10} y={yPos(tick)+4} textAnchor="end">{+tick.toPrecision(5)}</text><line x1={left} y1={yPos(tick)} x2={right} y2={yPos(tick)} stroke={tick===0?'#c5d2ce':'#e2e9e6'} strokeDasharray={tick===0?'':'3 4'}/></g>)}
      {labels.map(month=><text key={month} x={xPos(month)} y={height-6} textAnchor="middle">{month?month+'月':'期初'}</text>)}
      {valid(floor)&&<line x1={left} x2={right} y1={yPos(floor)} y2={yPos(floor)} stroke="#cc633e" strokeDasharray="5 5"/>}
      {hover!==null&&<line x1={xPos(index)} x2={xPos(index)} y1={top} y2={bottom} stroke="#9caea7" strokeDasharray="3 3"/>}
      {lineKeys.map(key=><g key={key}><polyline points={points(key)} fill="none" stroke={colors[key]} strokeWidth={key==='A'?2:2.5} strokeLinejoin="round" strokeDasharray={key==='A'?'5 4':''}/><circle cx={xPos(index)} cy={yPos(result[key][metric][index])} r="4" stroke="white" strokeWidth="1.5" fill={colors[key]}/></g>)}
    </svg>{hover!==null&&<div className="tooltip" style={{left:(xPos(index)/width*100)+'%',transform:index>result.length*.62?'translateX(-106%)':'translateX(6%)'}}><b>{index?'第 '+index+' 月':'期初'} · 万元</b>{lineKeys.map(key=><div key={key}><span>{key} {names[key]}</span><b>{money(result[key][metric][index])}</b></div>)}</div>}</div>:<Empty>补齐持有期、付款计划及净现金后显示走势</Empty>}
    {!detail&&<div className="panel-foot">{metric==='totals'?'含期初付款，不计折现及融资。':'含已确认收付，最低点可发生在月内。'}<span className="spacer"/><Link onClick={()=>go('cash')}>逐月查看</Link></div>}
  </Panel>
}
function Trial(){
  const {data,result,changePlan,trial,reset,saveTrial,readOnly,open,busy,record}=useApp()
  const plan=data.plans.C
  const set=patch=>changePlan('C',patch)
  const upper=Math.max(150,Math.ceil((record.data.plans.C.cost||0)*1.5/10)*10)
  const locked=readOnly || plan.payment==='parts'
  return <Panel title="现场试算" icon={SlidersHorizontal} extra={!readOnly&&<button className="link" disabled={!trial} onClick={reset}><RotateCcw size={14}/>重置</button>} className="trial">
    <div className="trial-body"><div className="trial-title"><Plan code="C"/><Badge tone={trial?'orange':'gray'}>{readOnly?'已锁定':trial?'未保存':'工作稿'}</Badge></div>
    <label className="bigcost">局改总投入<div><input aria-label="局改总投入" type="number" min="0" step="any" disabled={locked} placeholder="待补" value={plan.cost??''} onChange={event=>set({cost:numeric(event.target.value)})}/><small>万元</small></div></label>
    <input className="slider" aria-label="拖动修改总投入" type="range" min="0" max={upper} step="0.1" value={Math.min(upper,plan.cost??0)} style={{'--value':Math.max(0,Math.min(100,100*(plan.cost||0)/upper))+'%'}} disabled={locked} onChange={event=>set({cost:+event.target.value})}/>
    <div className="range-labels"><span>0</span><span>{upper} 万</span></div>
    <FormRow><Field label="过渡期" type="number" min="0" unit="月" disabled={readOnly} value={plan.duration} onChange={duration=>set({duration})}/><Field label="稳定月净现金" type="number" unit="万" disabled={readOnly} value={plan.steady} onChange={steady=>set({steady})}/></FormRow>
    {data.sample&&!readOnly&&<div className="quick"><button disabled={locked} onClick={()=>set({cost:92})}>报价降至 92 万</button><button disabled={locked} onClick={()=>set({cost:92,duration:3,steady:15,early:8,overrides:{}})}>联合下行</button></div>}
    {plan.payment!=='start'&&<Link onClick={()=>open('plan','C')}>核对付款方式及明细</Link>}
    {Object.keys(plan.overrides).length>0&&<p className="hint">已单独指定的月份优先于阶段参数。</p>}
    <div className="lines"><div><span>较 B 静态回收</span><b>{monthText(result.CB.payback)}</b></div><div><span>现金约束上限</span><b>{amountText(result.affordable)}</b></div><div><span>业主预算上限</span><b>{amountText(data.budget)}</b></div></div>
    {readOnly?<div className="muted"><LockKeyhole size={14}/> 会议快照只读</div>:<Button kind="primary" className="full" onClick={trial?saveTrial:()=>open('plan','C')} disabled={busy} icon={trial?Calculator:SlidersHorizontal}>{trial?'保存本次试算':'调整完整参数'}</Button>}
    </div></Panel>
}
export function Decision(){
  const {data,result,go,open,trial,readOnly}=useApp()
  const [title,message]=advice(data,result)
  const issues=[...(result.conflict?[[result.conflict.date+' 封房冲突 · '+result.conflict.occupied+' 间','works']]:[]),...(result.C.over>0?[['局改超预算 '+money(result.C.over)+' 万元','cash']]:[]),...(result.C.gap>0?[['付款后低于底线 '+money(result.C.gap)+' 万元','cash']]:result.C.gap===null?[['付款及现金底线待核','cash']]:[]),...result.C.gates.map(item=>[item.name+' · '+gateStatus(item,data.asOf)+' · '+item.owner,'gates']),...result.C.stale.map(item=>[item.title+'已过期','docs'])]
  return <div className="stack"><div className="hero"><Facade/><div className="hero-body"><div className="eyebrow"><TrendingUp size={16}/>{trial?'试算建议':'评审建议'}<span/>{data.term?data.term+' 个月持有期':'持有期待补'}</div><h2>{title}</h2>
    <div className="critical">{result.C.gap>0?<button onClick={()=>go('cash')}>现金缺口 {money(result.C.gap)} 万元</button>:<button onClick={()=>go('cash')}>{valid(result.C.gap)?'现金未跌破底线':'现金底线待核'}</button>}{result.C.gates.length>0&&<button onClick={()=>go('gates')}>{result.C.gates.length>1?result.C.gates.length+' 项条件未结':result.C.gates[0].name+' · '+gateStatus(result.C.gates[0],data.asOf)}<ChevronRight size={13}/></button>}{result.conflict&&<button onClick={()=>go('works')}>封房冲突</button>}{result.C.stale.length>0&&<button onClick={()=>go('docs')}>引用资料过期</button>}{result.C.over>0&&<button onClick={()=>go('cash')}>超预算 {money(result.C.over)} 万元</button>}</div>
    <div className="hero-kpis">{[['局改较纯运营净现值',signed(result.CB.npv),'CB'],['局改最低可用现金',money(result.C.low),'low'],['与纯运营等值的总投入',money(result.economic),'limit']].map(([label,value,focus])=><button key={label} onClick={()=>open('trace',focus)}><span>{label}<ArrowUpRight size={13}/></span><strong>{value}<small>{value==='待核'?'':'万元'}</small></strong></button>)}</div></div></div>
    {!readOnly&&(!result.order.length || !data.subject || !data.start)&&<div className="onboard"><div><h3>补齐比较依据</h3><p>{!data.start||!data.subject?'先确认项目起算日、现金归属和持有期。':''}{!result.order.length?message:''}</p></div><div className="actions"><Button onClick={()=>open('settings')}>业主约束</Button><Button onClick={()=>go('docs')}>收集资料</Button><Button kind="primary" onClick={()=>open('quick')}>录入三案</Button></div></div>}
    <div className="overview"><div className="stack"><Comparison simple/><FlowChart/></div><div className="stack"><Trial/><Panel title="局改实施提醒" extra={<Link onClick={()=>go('gates')}>核验条件</Link>} className="alerts">{issues.length?issues.slice(0,4).map(([text,target],index)=><button key={index} onClick={()=>go(target)}><TriangleAlert size={15}/>{text}<ChevronRight size={15}/></button>):<p><CircleCheck size={16}/> 暂无已登记的未结条件</p>}</Panel></div></div>
  </div>
}
export function Trace({focus}){
  const {data,result,go}=useApp()
  const low=focus==='low',limit=focus==='limit'
  return <Modal title={low?'最低可用现金':limit?'局改等值投入':'局改相对纯运营的净现值'} hint="C 运营加局改 · B 纯运营改善 · 单位万元" footer={<Link onClick={()=>go('cash')}>查看逐月底稿</Link>}>
    <Stats items={low?[['期初可用',money(data.cash)],['最低余额',money(result.C.low)],['底线缺口',money(result.C.gap)]]:limit?[['局改报价',money(data.plans.C.cost)],['较 B 净现值',signed(result.CB.npv)],['等值投入',money(result.economic)]]:[['期初差额',signed(result.CB.changes[0])],['期末累计',signed(result.CB.net)],['折现后合计',signed(result.CB.npv)]]}/>
    <Note>{low?'逐笔累加局改方案的全额收付，包含期初投资，受限资金与未确认融资不参与。最低点为 '+(result.C.when||'待核')+'。':limit?'在总价期初一次付清、其他现金流固定时，等值投入 = 局改总价 + 相对纯运营的净现值。该价格还需另行核对预算和现金底线。':'期初差额不折现，后续逐月差额除以 (1 + 月折现率) 的月份次方，再全部加总。月折现率为 '+money(data.rate,3)+'%。'}</Note>
    <h4>输入依据</h4>{(low?['C']:['B','C']).map(key=><div className="source" key={key}><Plan code={key}/><p>{data.plans[key].source||'尚未填写依据'} · 总投入 {money(data.plans[key].cost)} 万元</p></div>)}
  </Modal>
}
