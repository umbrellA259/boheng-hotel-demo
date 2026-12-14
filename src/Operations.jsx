import {useState} from 'react'
import {Plus,FileUp,Download,History,Paperclip} from 'lucide-react'
import {baseline,money,valid,numeric,rowError,localDay} from './engine.mjs'
import {Button,Badge,Panel,Table,Tabs,Link,Empty,Note,Stats,Modal,Field,FormRow,fieldsFor,useApp,request} from './ui.jsx'
const labels={rooms:'可售间夜',sold:'售出间夜',revenue:'房费收入'}
const rowKey=row=>[row.month,row.rooms,row.sold,row.revenue].join('|')
export function Operations(){
  const {data,open,readOnly,exportFile}=useApp()
  const [tab,setTab]=useState('全部记录')
  const active=data.months.filter(row=>row.state==='已采用')
  const stats=baseline(active)
  const rows=data.months.filter(row=>tab==='全部记录'||tab===row.state)
  return <div className="stack"><Panel title="客房经营基线" hint={'已采用 '+active.length+' 个月 · 汇总分子和分母后计算'} extra={<div className="actions">{!PUBLIC_DEMO&&<Button icon={Download} onClick={()=>exportFile('template')}>月报模板</Button>}{!readOnly&&<><Button icon={Plus} onClick={()=>open('month')}>手动录入</Button>{!PUBLIC_DEMO&&<Button icon={FileUp} kind="primary" onClick={()=>open('import')}>导入月报</Button>}</>}</div>}>
    <Stats items={[["平均房价 ADR",money(stats.adr),'元'],['入住率 OCC',money(stats.occ),'%'],['每可售房收入 RevPAR',money(stats.revpar),'元'],['客房收入',money(stats.revenue),'元']]}/><div className="panel-foot">可售 {money(stats.rooms,0)} 间夜　售出 {money(stats.sold,0)} 间夜　·　平均房价 = 房费 ÷ 售出间夜，每可售房收入 = 房费 ÷ 可售间夜</div></Panel>
    <Panel title="月报及修订记录" extra={<Tabs value={tab} onChange={setTab} items={['全部记录','待复核','已采用','已退回']}/>}>{rows.length?<Table headers={['月份','可售间夜','售出间夜','房费（元）','平均房价','入住率','RevPAR','状态','']} align="lrrrrrrll">{rows.map(row=>{const metrics=baseline([row]);return <tr className="linked" onClick={()=>open('review',row.id)} key={row.id}><td>{row.month}<small>{row.supplier}</small></td><td>{money(row.rooms,0)}</td><td>{money(row.sold,0)}</td><td>{money(row.revenue)}</td><td>{money(metrics.adr)}</td><td>{valid(metrics.occ)?money(metrics.occ)+'%':'待核'}</td><td>{money(metrics.revpar)}</td><td><Badge>{row.state}</Badge>{row.back&&<small>{labels[row.back]}待补</small>}</td><td><Link>{readOnly?'查看':'复核'}</Link></td></tr>})}</Table>:<Empty>此处暂无月报</Empty>}
    <div className="panel-foot">同月仅采用一个版本。退回单个字段后，只暂停依赖该字段的指标。经营基线不自动外推为未来净现金。</div></Panel></div>
}
export function ImportModal({manual}){
  const {record,data,save,upload}=useApp()
  const [item,setItem]=useState({unit:'元',supplier:'',month:'',rooms:null,sold:null,raw:null,locator:''})
  const [sheet,setSheet]=useState([]),[file,setFile]=useState(null),[loading,setLoading]=useState(false),[message,setMessage]=useState('')
  const field=fieldsFor(item,setItem)
  const preview=async event=>{
    const selected=event.target.files[0];setFile(null);setSheet([]);setMessage('');if(!selected)return
    setLoading(true)
    try{const lines=await request('preview?project='+record.id+'&name='+encodeURIComponent(selected.name),selected);setFile(selected);setSheet(lines)}catch(error){setMessage(error.message)}finally{setLoading(false)}
  }
  const existing=new Set(data.months.filter(row=>!row.back && row.state!=='已退回').map(rowKey))
  const incoming=manual?[item]:sheet
  const rows=incoming.map(row=>{
    const revenue=valid(row.raw)?Math.round(row.raw*(item.unit==='万元'?10000:1)*100)/100:null
    const candidate={month:row.month,rooms:row.rooms,sold:row.sold,revenue,raw:row.raw,unit:item.unit,supplier:item.supplier.trim(),locator:row.locator,reviewer:'',reason:'',state:'待复核'}
    const error=row.error || rowError(candidate)
    const duplicate=existing.has(rowKey(candidate))
    const conflict=data.months.some(old=>old.month===candidate.month)||incoming.some(other=>other!==row&&other.month===row.month)
    existing.add(rowKey(candidate))
    return {candidate,duplicate,conflict,error}
  })
  const fresh=rows.filter(row=>!row.duplicate)
  const apply=async()=>{
    if(!item.supplier.trim()||!fresh.length||rows.some(row=>row.error))throw new Error('请核对供数人和预览结果')
    const attachment=file?await upload(file):null
    const added=fresh.map(({candidate})=>({...candidate,id:crypto.randomUUID(),attachment,recorded:localDay()}))
    await save({...data,months:[...added,...data.months]},'提交月报复核 · '+added.length+' 条')
  }
  return <Modal title={manual?'录入月报':'导入经营月报'} wide={!manual} hint="按整店月份录入，提交后须由另一人复核采用。请勿上传住客个人信息。" onSubmit={apply} submit="提交复核" disabled={loading||rows.some(row=>row.error)||!fresh.length}>
    <FormRow>{field('supplier','供数人',{required:true})}{field('unit','原始房费单位',{options:['元','万元']})}{manual?<>{field('month','月份',{type:'month',required:true})}{field('raw','房费收入',{type:'number',min:0})}{field('rooms','可售间夜',{type:'number',min:0,step:1})}{field('sold','售出间夜',{type:'number',min:0,step:1})}{field('locator','原件名称及行列',{wide:true,required:true})}</>:<label className="filebox wide"><FileUp size={22}/>选择模板文件 · XLSX 或 CSV<input type="file" accept=".xlsx,.csv" onChange={preview} disabled={loading}/></label>}</FormRow>
    {message&&<Note tone="warn">{message}</Note>}{loading&&<p>正在核对月报…</p>}
    {!manual&&rows.length>0&&<Table className="scrolltable" headers={['行号','月份','可售','售出','房费（元）','检查结果']}>{rows.map(({candidate,duplicate,conflict,error},index)=><tr key={index}><td>{incoming[index].line}</td><td>{candidate.month}</td><td>{candidate.rooms??'—'}</td><td>{candidate.sold??'—'}</td><td>{money(candidate.revenue)}</td><td className={error?'neg':''}>{error || (duplicate?'重复，跳过':conflict?'修订，保留原版':'可提交')}</td></tr>)}</Table>}
    {manual && item.month && rows[0].error?<Note tone="warn">{rows[0].error}</Note>:rows.length>0&&<Note>{rows.some(row=>row.error)?'存在错误，本批次不写入。':!fresh.length?'重复月报，无需再次提交。':manual?'换算收入 '+money(rows[0].candidate.revenue)+' 元。'+(rows[0].conflict?'存在同月数据，复核前保留原版。':''):'共 '+rows.length+' 行，准备提交 '+fresh.length+' 行。'}</Note>}
  </Modal>
}
export function ReviewModal({id}){
  const {data,save,readOnly,record}=useApp()
  const row=data.months.find(entry=>entry.id===id)
  const [form,setForm]=useState({reviewer:'',reason:'',decision:'采用',back:'rooms',due:'',owner:row.supplier})
  const field=fieldsFor(form,setForm)
  const apply=()=>{
    if(!form.reviewer.trim()||form.reviewer.trim()===row.supplier.trim())throw new Error('不能自审，请由其他人员复核')
    if(!form.reason.trim())throw new Error('请填写复核依据')
    const adopted=row.state==='已采用',accept=form.decision==='采用'
    const months=data.months.map(entry=>{
      if(entry.id===id) return {...entry,reviewer:form.reviewer.trim(),reason:form.reason,state:accept||adopted?'已采用':'已退回',back:accept?null:form.back,history:[...(entry.history||[]),{...form,date:localDay()}]}
      if(accept && row.month===entry.month && entry.state==='已采用')return {...entry,state:'已替代'}
      return entry
    })
    const docs=accept?data.docs.map(item=>item.id==='MR'+id && item.status==='待补'?{...item,status:'已复核',reviewer:form.reviewer,note:form.reason}:item):[...data.docs.filter(item=>item.id!=='MR'+id),{id:'MR'+id,title:row.month+' '+labels[form.back],status:'待补',owner:form.owner,deadline:form.due,note:form.reason,scope:'ABC',fields:labels[form.back],impact:form.back==='rooms'?'入住率、每可售房收入待核':form.back==='sold'?'入住率及平均房价待核':'平均房价和每可售房收入待核',history:[]}]
    return save({...data,months,docs},form.decision+'月报 · '+row.month)
  }
  return <Modal title={row.month+' 经营月报'} hint={row.locator} onSubmit={readOnly?null:apply} submit="确认复核"><Stats items={[["可售间夜",money(row.rooms,0)],['售出间夜',money(row.sold,0)],['原始房费',money(row.raw),row.unit]]}/>
  <div className="source">供数人 {row.supplier}　上次复核 {row.reviewer||'—'}　{row.reason}<p>收入换算后 {money(row.revenue)} 元</p>{row.attachment&&<a href={'/api/file?project='+record.id+'&file='+row.attachment.file}>下载原始月报</a>}</div>
  {!readOnly&&<FormRow>{field('decision','处理方式',{options:['采用','退回']})}{field('reviewer','复核人',{required:true})}{form.decision==='退回'&&<>{field('back','退回字段',{options:Object.entries(labels)})}{field('owner','补件人',{required:true})}{field('due','补齐期限',{type:'date',required:true})}</>}{field('reason','采用依据或退回原因',{wide:true,required:true})}</FormRow>}
  {row.history?.map((entry,index)=><p className="hint" key={index}>{entry.date} · {entry.reviewer} · {entry.decision} · {entry.reason}</p>)}
  </Modal>
}
