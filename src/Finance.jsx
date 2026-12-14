import {useState} from 'react'
import {Pencil,Plus,Trash2,ArrowUpRight,Settings2,Calculator,FileSpreadsheet} from 'lucide-react'
import {names,keys,money,amountText,netCash,valid,numeric,signed,monthText,payments,calculate,closureStats,localDay,sum} from './engine.mjs'
import {quoteTotal} from './project.mjs'
import {Comparison,FlowChart} from './Decision.jsx'
import {Button,Badge,Panel,Table,Plan,Tabs,Link,Empty,Note,Stats,Modal,Field,FormRow,fieldsFor,useApp} from './ui.jsx'
const amount={type:'number',unit:'万元'}
const planOptions=keys.map(key=>[key,key+' · '+names[key]])

function NetCashForm({plan,setPlan}){
  const [slot,setSlot]=useState('steady')
  const table=plan.conversions||{}
  const item=table[slot]||{mode:'revenue',settled:true,fees:0}
  const setItem=entry=>setPlan({...plan,conversions:{...table,[slot]:entry}})
  const field=fieldsFor(item,setItem)
  const value=netCash(item)
  const write=()=>setPlan({...plan,[slot]:+value.toFixed(6),conversions:{...table,[slot]:{...item,applied:+value.toFixed(6)}}})
  return <div className="convert stack">
    <Tabs items={[["steady","稳定期"],["early","过渡期"]]} value={slot} onChange={setSlot}/>
    <FormRow>{field('mode','核算依据',{options:[['revenue','权责发生收入'],['received','实际收款']]})}{field('income',item.mode==='received'?'月实收金额':'月收入',amount)}{field('costs','经营成本（不含另列渠道费）',amount)}{field('tax','实付税费',amount)}{item.mode!=='received'&&field('working','营运资金增加额',amount)}{field('renewal','更新付款',amount)}{field('fees','单列渠道费',{...amount,min:0})}<label className="check"><input type="checkbox" checked={item.settled} onChange={event=>setItem({...item,settled:event.target.checked})}/>计入的收入已扣渠道费</label></FormRow>
    <div className="source">{item.mode==='received'?'使用实收，不再扣同笔营运资金。':''}{item.settled&&item.fees>0?'渠道费已扣除，本次不再扣减。':''}空白项按待核处理，确认为零请填写 0。</div>
    <div className="actions"><b>月净现金　{amountText(value)}</b><span className="spacer"/><Button disabled={!valid(value)} onClick={write}>填入{slot==='steady'?'稳定期':'过渡期'}</Button></div>
    {valid(item.applied)&&item.applied!==value&&<Note tone="warn">调节表已变更，需重新填入才会影响方案。</Note>}
  </div>
}

export function QuickPlans(){
  const {data,save}=useApp()
  const [plans,setPlans]=useState(data.plans)
  const result=calculate({...data,plans})
  const fields=[['cost','总投入',{min:0}],['payment','付款方式',{options:[['','待补'],['start','期初付清'],['parts','分期支付']]}],['duration','过渡月数',{step:1,min:0,max:120}],['early','过渡期每月净现金'],['steady','稳定期每月净现金'],['source','取值依据',{type:'text',maxLength:180}]]
  return <Modal title="三案快速录入" hint="金额单位为万元。每个方案填含必修在内的总投入，净现金已扣日常经营支出。" wide onSubmit={()=>save({...data,plans},'更新方案 A、B、C')} submit="保存三案">
    <div className="cards">{keys.map(code=>{
      const field=fieldsFor(plans[code],value=>setPlans({...plans,[code]:value}))
      return <div className="stack" key={code}><Plan code={code}/>{fields.map(([key,label,options])=>field(key,label,{type:options?.options?'text':'number',...options}))}</div>
    })}</div>
    <Note>相对纯运营的局改净现值　{amountText(result.CB.npv)}。分期金额及指定月份净现金请在单个方案中核对，未对齐的计划暂不计算。</Note>
  </Modal>
}
export function Plans(){
  const {result,data,open,readOnly,go}=useApp()
  return <div className="stack">{!readOnly&&<div className="strip">同一业主、同一持有期，按项目净现金比较。<span className="spacer"/><Button onClick={()=>open('quick')} icon={Pencil}>三案快速录入</Button></div>}<div className="cards">{keys.map(key=>{const plan=data.plans[key];return <Panel key={key} title={<Plan code={key}/>} extra={<Link onClick={()=>open('plan',key)}>{readOnly?'查看':'编辑'}</Link>}><div className="inside"><p className="desc">{plan.note||'尚未填写措施范围'}</p><div className="lines"><div><span>项目总投入</span><b>{amountText(plan.cost)}</b></div><div><span>过渡期</span><b>{plan.duration??'待核'} 个月</b></div><div><span>稳定月净现金</span><b>{amountText(plan.steady)}</b></div><div><span>付款方式</span><b>{!payments(plan,data.term)?'待核':plan.payment==='start'?'期初付清':'分期支付'}</b></div></div><div className="muted">{plan.source||'依据待补'}</div></div></Panel>})}</div><Comparison/><Panel title="局改投入临界值" extra={<Link onClick={()=>go('cash')}>核对现金</Link>}><Stats items={[["相对 B 等值",money(result.economic),'万'],['现金约束上限',money(result.affordable),'万'],['业主预算上限',money(data.budget),'万'],['三项最低值',money(result.ceiling),'万','pos']]}/><div className="panel-foot">仅适用局改总价期初一次支付、未来现金固定的情景。分期付款请逐笔核对。</div></Panel>
    <Panel title="运营替代与工程措施" extra={!readOnly&&<Button icon={Plus} onClick={()=>open('action')}>登记问题</Button>}>{data.actions.length?<Table headers={['问题','每百间夜投诉','纯运营措施','工程措施','试点费用（万）','验证标准','负责人 / 复测日','']}>{data.actions.map((item,index)=><tr key={index}><td>{item.issue}</td><td>{item.sold>0&&valid(item.count)?money(item.count*100/item.sold):'待核'}</td><td>{item.ops}</td><td>{item.work}</td><td>{money(item.cost)}</td><td>{item.target}</td><td>{item.owner}<small>{item.due}</small></td><td><Link onClick={()=>open('action',index)}>查看</Link></td></tr>)}</Table>:<Empty>登记客诉、替代措施与复测标准</Empty>}<div className="panel-foot">试点预算与收益需经核对后录入方案，未验证的房价溢价不自动计入净现金。</div></Panel>
  </div>
}
export function PlanModal({code}){
  const {data,readOnly,save,trial}=useApp()
  const [plan,setPlan]=useState(data.plans[code])
  const [month,setMonth]=useState(null),[net,setNet]=useState(null)
  const field=fieldsFor(plan,setPlan)
  const [convert,setConvert]=useState(false)
  const change=(key,value)=>setPlan({...plan,[key]:value})
  const changePart=(index,patch)=>change('parts',plan.parts.map((part,position)=>position===index?{...part,...patch}:part))
  const removeMonth=key=>{const values={...plan.overrides};delete values[key];change('overrides',values)}
  const apply=async()=>{
    if(month!==null||net!==null)throw new Error('请先添加或清空未提交的指定月现金')
    await save({...data,plans:{...data.plans,[code]:plan}},'更新方案 '+code+' · '+names[code])
  }
  return <Modal title={'方案 '+code+' · '+names[code]} hint="净现值按月末折现。可另填到账日，用于核对月内可用余额。" onSubmit={readOnly?null:apply} submit={trial?'连同试算保存':'保存方案'} wide>
    <fieldset disabled={readOnly}><FormRow>{field('note','措施与范围',{wide:true,maxLength:160})}{field('cost','总投入',{...amount,min:0})}{field('basis','比较口径',{options:['税后项目','税前项目',['','待核']]})}{field('duration','过渡期',{type:'number',unit:'个月',min:0,max:120,step:1})}{field('early','过渡期每月净现金',amount)}{field('steady','稳定期每月净现金',amount)}{field('payment','付款方式',{options:[['','待补付款计划'],['start','期初一次付清'],['parts','分期支付']]})}{field('incomeDay','月内净现金到账日',{type:'number',min:1,max:31,step:1,unit:'日',placeholder:'默认月末'})}{field('source','报价及现金的来源或假设',{wide:true,maxLength:180})}</FormRow>
    <Button icon={Calculator} onClick={()=>setConvert(!convert)}>{convert?'收起现金调节表':'从收入核算净现金'}</Button>
    {convert&&<NetCashForm plan={plan} setPlan={setPlan}/>}
    {plan.payment==='parts'&&<><h4>分期付款 · 0 代表期初</h4>{plan.parts.map((part,index)=><div className="rowedit" key={index}><Field label="月份" type="number" min={0} max={data.term||120} step={1} value={part.month} onChange={month=>changePart(index,{month})}/><Field label="付款日" type="number" min={1} max={31} step={1} placeholder="默认月初" value={part.day} onChange={day=>changePart(index,{day})}/><Field label="金额" {...amount} min={0} value={part.amount} onChange={amount=>changePart(index,{amount})}/><Button icon={Trash2} aria-label="移除该笔" onClick={()=>change('parts',plan.parts.filter((row,position)=>position!==index))}/></div>)}<div className="rowedit"><Button icon={Plus} onClick={()=>change('parts',[...plan.parts,{month:null,amount:null}])}>添加付款</Button><span>合计 {money(sum(plan.parts.map(row=>row.amount)))} 万元</span>{!payments(plan,data.term)&&<Badge tone="orange">未对齐，相关回报待核</Badge>}</div></>}
    <h4>指定月份净现金</h4><p className="hint">仅填写与阶段预测不同的月份，优先于过渡期和稳定期的默认值。</p>
    <div className="tags">{Object.entries(plan.overrides).map(([key,value])=><button key={key} type="button" onClick={()=>removeMonth(key)}>第 {key} 月 · {money(value)} 万 {readOnly?'':'×'}</button>)}</div>
    {!readOnly&&<div className="rowedit"><Field label="月份" type="number" value={month} min="1" step="1" max={data.term||120} onChange={setMonth}/><Field label="净现金" {...amount} value={net} onChange={setNet}/><Button icon={Plus} disabled={!Number.isInteger(month)||month<1||month>(data.term||120)||!valid(net)} onClick={()=>{change('overrides',{...plan.overrides,[month]:net});setMonth(null);setNet(null)}}>添加</Button></div>}
    </fieldset>
  </Modal>
}
export function ActionModal({index}){
  const {data,save,readOnly}=useApp()
  const [item,setItem]=useState(data.actions[index]||{})
  const field=fieldsFor(item,setItem)
  const submit=()=>{const actions=data.actions.slice();actions[index??actions.length]=item;return save({...data,actions},'记录试点 · '+item.issue)}
  return <Modal title="问题与验证措施" onSubmit={!readOnly&&submit}><fieldset disabled={readOnly}><FormRow>{field('issue','问题及区域',{wide:true,required:true})}{field('sold','售出间夜',{type:'number',step:1,min:0})}{field('count','去重投诉量',{type:'number',step:1,min:0})}{field('ops','纯运营措施',{wide:true})}{field('work','工程措施',{wide:true})}{field('target','复测通过标准',{wide:true})}{field('owner','负责人')}{field('cost','试点预算',amount)}{field('due','复测日',{type:'date'})}</FormRow></fieldset></Modal>
}
export function Cash(){
  const {data,result,open,readOnly,exportFile}=useApp()
  const [tab,setTab]=useState('CB')
  const [key,setKey]=useState('C')
  const pair=result[tab],single=result[key]
  return <div className="stack"><Panel title="业主资金约束" extra={<Link onClick={()=>open('settings')}>项目设置</Link>}><Stats items={[["期初可动用",money(data.cash),'万元'],['现金底线',money(data.floor),'万元'],['局改最低余额',money(result.C.low),'万元',result.C.gap>0?'neg':''],['局改资金缺口',money(result.C.gap),'万元',result.C.gap>0?'neg':'pos']]}/><div className="panel-foot">最低点 {result.C.when||'待核'} · 持有 {data.term??'待补'} 个月 · 月有效折现率 {money(data.rate,3)}% · 受限资金与未确认借款已排除</div></Panel>
  <FlowChart detail/>
  <Panel title="逐月复算" extra={<Button icon={FileSpreadsheet} onClick={()=>exportFile('book')}>导出明细</Button>}><div className="toolbar"><Tabs value={tab} onChange={setTab} items={[["CB","C − B"],["CA","C − A"],["BA","B − A"],['balance','逐笔余额']]}/>{!pair?<Tabs value={key} onChange={setKey} items={keys}/>:<span>净现值 <b>{signed(pair.npv)}</b> 万元　静态回收 <b>{monthText(pair.payback)}</b></span>}</div>
  {!result.length?<Empty>请先填写持有期</Empty>:pair?<Table className="scrolltable" headers={['时点',tab[0]+' 净现金',tab[1]+' 净现金','当期增量','累计增量','折现增量','候选余额']} align="lrrrrrr">{pair.changes.map((value,month)=><tr key={month}><td>{month?'第 '+month+' 月':'期初'}</td><td>{money(result[tab[0]].flow[month])}</td><td>{money(result[tab[1]].flow[month])}</td><td>{signed(value)}</td><td className={pair.totals[month]<0?'neg':''}>{signed(pair.totals[month])}</td><td>{signed(pair.discounted[month])}</td><td>{money(result[tab[0]].balances[month])}</td></tr>)}</Table>:<Table className="scrolltable" headers={['时点 · 事项','本笔收付','可用余额','相对底线']} align="lrrr">{single.dates.map((row,index)=><tr key={index}><td>{row.label}</td><td>{signed(row.amount)}</td><td>{money(row.balance)}</td><td className={valid(data.floor)&&row.balance<data.floor?'neg':''}>{valid(row.balance)&&valid(data.floor)?signed(row.balance-data.floor):'待核'}</td></tr>)}</Table>}
  <div className="panel-foot">单位万元。按起算日所在月为首月模拟，缺付款日默认月初，经营净现金默认月末。月表无法证明每日达标。融资不计入项目净现值。</div></Panel>
  <Panel title="其他收付与融资" extra={!readOnly&&<Button icon={Plus} onClick={()=>open('fund')}>登记收付</Button>}>{data.funding.length?<Table headers={['方案','收付事项','月份','收付日','同日次序','金额（万元）','确认状态','']}>{data.funding.map((item,index)=><tr key={index}><td><Plan code={item.key}/></td><td>{item.name}</td><td>{item.month}</td><td>{item.day??'月初'}</td><td>{item.order}</td><td>{signed(item.amount)}</td><td>{item.confirmed?'已确认':'未确认'}</td><td>{!readOnly&&<Link onClick={()=>open('fund',index)}>编辑</Link>}</td></tr>)}</Table>:<Empty>未登记其他收付</Empty>}</Panel></div>
}
export function FundModal({index}){
  const {data,save}=useApp()
  const [item,setItem]=useState(data.funding[index]||{key:'C',order:1,confirmed:false})
  const field=fieldsFor(item,setItem)
  const apply=()=>{const funding=data.funding.slice();funding[index??funding.length]=item;return save({...data,funding},'更新其他收付')}
  return <Modal title="登记其他收付" hint="同日按次序从小到大结算。工程付款为 0，经营净现金为 100。超出月末的日期按月末计。" onSubmit={apply}><FormRow>{field('key','方案',{options:planOptions})}{field('name','收付事项',{required:true})}{field('month','月份（0 为期初）',{type:'number',step:1,min:0,max:data.term||120,required:true})}{field('day','收付日',{type:'number',step:1,min:1,max:31,placeholder:'默认月初'})}{field('order','同日次序',{type:'number',step:1,required:true})}{field('amount','金额（支出为负）',{...amount,required:true})}<label className="check"><input type="checkbox" checked={item.confirmed} onChange={event=>setItem({...item,confirmed:event.target.checked})}/>已确认到账或支付</label></FormRow></Modal>
}
