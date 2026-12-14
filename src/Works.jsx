import {useState} from 'react'
import {Plus,Trash2,CalendarDays,Pencil} from 'lucide-react'
import {money,valid,closureStats,localDay,signed} from './engine.mjs'
import {quoteTotal} from './project.mjs'
import {Button,Badge,Panel,Table,Link,Empty,Note,Stats,Modal,Field,FormRow,fieldsFor,useApp} from './ui.jsx'
export function Works(){
  const {data,result,open,readOnly}=useApp()
  const [period,setPeriod]=useState((result.conflict?.date || data.closures[0]?.start || data.start || localDay()).slice(0,7))
  const {calendar,closed,available,conflicts}=closureStats(data,period)
  const total=quoteTotal(data.quoteRows)
  return <div className="stack"><Panel title="局改报价核对" extra={!readOnly&&<Button icon={Pencil} onClick={()=>open('quote')}>编辑清单</Button>}><Stats items={[["明细承担额",money(total,4),'万'],['原表合计',money(data.stated,4),'万'],['原表减明细',valid(total)&&valid(data.stated)?money((data.stated-total)*10000):'待核','元'],['C 当前采用',money(data.plans.C.cost),'万']]}/>
    {data.quoteRows.length?<Table headers={['项目与范围','含税总价（万）','房量','单房造价（万）','承担比例','计入金额（万）']}>{data.quoteRows.map((row,index)=><tr key={index}><td>{row.name}</td><td>{money(row.amount,4)}</td><td>{row.rooms||'—'}</td><td>{row.rooms?money(row.amount/row.rooms):'—'}</td><td>{row.share}%</td><td>{row.replaced?'已被替代':money(row.amount*row.share/100,4)}</td></tr>)}</Table>:<Empty>目前仅采用方案总价，可补录同范围报价清单。</Empty>}
    <div className="panel-foot">{data.quoteReason||'仅计入业主承担的金额，已被新工程替代的必修项不重复计算。'}</div></Panel>
    <Panel title="封房日历" icon={CalendarDays} extra={<div className="actions"><input aria-label="查看月份" type="month" value={period} onChange={event=>event.target.value&&setPeriod(event.target.value)}/>{!readOnly&&<Button icon={Plus} onClick={()=>open('closure',{period})}>新增封房</Button>}</div>}>
      <Stats items={[["客房总量",data.rooms??'待补','间'],['去重停卖',closed,'间夜'],['剩余可售',available??'待核','间夜'],['冲突日期',conflicts.length,'天',conflicts.length?'neg':'']]}/>
      <div className="calendar">{calendar.map(day=><div key={day.day} title={[...day.rooms].join('、')} className={conflicts.includes(day)?'conflict':day.rooms.size?'occupied':''}><small>{day.day.slice(-2)} 日</small><b>{day.rooms.size?day.rooms.size+' 间':'—'}</b></div>)}</div>
      {conflicts.length>0&&<Note tone="warn">已超封房上限或落在禁封期。{conflicts.map(day=>day.day+' 封 '+day.rooms.size+' 间').join('，')}</Note>}
      <div className="panel-foot">同一天同一房号只计一次。封房不直接扣减经营现金，实际损失须结合可迁移订单和单位贡献复核。<span className="spacer"/><Link onClick={()=>open('settings')}>设置限制</Link></div>
    </Panel><Panel title="全部封房安排">{data.closures.length?<Table headers={['起始日','末日（含）','房数','涉及房号','']}>{data.closures.map((row,index)=><tr key={index}><td>{row.start}</td><td>{row.end}</td><td>{row.rooms.length}</td><td>{row.rooms.join('、')}</td><td>{!readOnly&&<Link onClick={()=>open('closure',{index,period})}>编辑</Link>}</td></tr>)}</Table>:<Empty>未登记封房</Empty>}</Panel></div>
}
export function ClosureModal({value:{index,period}}){
  const {data,save}=useApp()
  const previous=data.closures[index]
  const [item,setItem]=useState(previous?{...previous,rooms:previous.rooms.join('，')}:{start:period+'-01'})
  const field=fieldsFor(item,setItem)
  const apply=()=>{
    const rooms=[...new Set(item.rooms.trim().split(/[、,，\s]+/).filter(Boolean))]
    if(!rooms.length||item.end<item.start || rooms.length>2000)throw new Error('请核对日期及房号，每次最多 2000 个房号')
    const closures=data.closures.slice();closures[index??closures.length]={...item,rooms}
    return save({...data,closures},'更新封房安排')
  }
  return <Modal title="登记封房安排" onSubmit={apply} footer={previous&&<Button kind="danger" onClick={()=>save({...data,closures:data.closures.filter((row,position)=>position!==index)},'移除封房安排')}>移除安排</Button>}><FormRow>{field('start','首日',{type:'date',required:true})}{field('end','末日（含）',{type:'date',required:true})}{field('rooms','房号，多个用逗号分隔',{type:'textarea',wide:true,placeholder:'301，302，303',required:true})}</FormRow></Modal>
}
export function QuoteModal(){
  const {data,save}=useApp()
  const [rows,setRows]=useState(data.quoteRows)
  const [stated,setStated]=useState(data.stated),[reason,setReason]=useState(data.quoteReason),[adopt,setAdopt]=useState('')
  const total=quoteTotal(rows)
  const apply=()=>{
    const cost=adopt==='total'?total:adopt==='stated'?stated:data.plans.C.cost
    if(adopt&&(!valid(cost)||!reason.trim()))throw new Error('请补齐采用金额及依据')
    const plans=adopt?{...data.plans,C:{...data.plans.C,cost,source:reason}}:data.plans
    return save({...data,plans,stated,quoteRows:rows,quoteReason:reason},'核对工程报价清单')
  }
  return <Modal title="局改报价清单" wide onSubmit={apply} hint="金额单位为万元。采用前请确认本清单包含同范围的必修、运营与新增工程。">
    {rows.map((row,index)=>{const field=fieldsFor(row,value=>setRows(rows.map((entry,position)=>position===index?value:entry)));return <div className="rowedit quote" key={index}>{field('name','项目',{required:true})}{field('amount','总价',{type:'number',min:0,required:true})}{field('rooms','房数',{type:'number',min:1,step:1})}{field('share','承担 %',{type:'number',min:0,max:100,required:true})}<label className="check"><input type="checkbox" checked={row.replaced} onChange={()=>setRows(rows.map((entry,position)=>index===position?{...entry,replaced:!entry.replaced}:entry))}/>已替代</label><Button icon={Trash2} aria-label="删除该项" onClick={()=>setRows(rows.filter((entry,position)=>position!==index))}/></div>})}
    <div className="rowedit"><Button icon={Plus} onClick={()=>setRows([...rows,{name:'',amount:null,share:100,replaced:false}])}>添加项目</Button><b>明细合计 {money(total,4)} 万元</b></div>
    <FormRow><Field label="原表合计" type="number" min="0" value={stated} onChange={setStated} unit="万元"/><Field label="采用方式" options={[["","保留方案现值"],["total","采用明细合计"],["stated","采用原表合计"]]} value={adopt} onChange={setAdopt}/><Field wide label="选择依据" value={reason} onChange={setReason} required={!!adopt}/></FormRow>
  </Modal>
}
