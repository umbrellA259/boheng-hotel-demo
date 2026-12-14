import {useState} from 'react'
import {Search,Plus,FileDown,Paperclip,CheckCircle2} from 'lucide-react'
import library from './review-demo.json'
import {names,keys,gateStatus,localDay} from './engine.mjs'
import {categories,docState,pendingDocs} from './project.mjs'
import {Button,Badge,Panel,Table,Plan,Tabs,Link,Empty,Note,Stats,Modal,Field,FormRow,fieldsFor,useApp} from './ui.jsx'
const scopeOptions=[['ABC','全部方案'],['AB','A、B'],['BC','B、C'],['AC','A、C'],...keys]
export function Documents(){
  const {data,open,readOnly,exportFile}=useApp()
  const [tab,setTab]=useState('全部'),[scope,setScope]=useState('全部')
  const pending=pendingDocs(data)
  const rows=data.docs.filter(item=>(tab==='全部'||pending.includes(item))&&(scope==='全部'||item.scope.includes(scope)))
  return <div className="stack"><Panel title="收件与复核" extra={<div className="actions"><Button icon={FileDown} onClick={()=>exportFile('requests')}>导出索取单</Button>{!readOnly&&<Button kind="primary" icon={Plus} onClick={()=>open('doc')}>新增资料</Button>}</div>}><Stats items={[["资料总数",data.docs.length,'项'],['已复核',data.docs.filter(item=>docState(item,data.asOf)==='已复核').length,'项','pos'],['待处理',pending.length,'项','warntext'],['已过期',pending.filter(item=>docState(item,data.asOf)==='已过期').length,'项']]}/></Panel>
  <Panel><div className="toolbar"><Tabs items={['全部','只看待处理']} value={tab} onChange={setTab}/><select aria-label="按方案" value={scope} onChange={event=>setScope(event.target.value)}><option>全部</option>{keys.map(key=><option key={key} value={key}>{key} {names[key]}</option>)}</select></div>{rows.length?<Table headers={['资料项','适用','处理人','期限','核对结果','对决策的影响','']}>{rows.map(item=><tr key={item.id} className="linked" onClick={()=>open('doc',item.id)}><td><b>{item.title}</b>{item.file&&<Paperclip size={13}/>}<small>{item.note}</small></td><td>{item.scope}</td><td>{item.owner}</td><td>{item.deadline||'—'}</td><td><Badge>{docState(item,data.asOf)}</Badge></td><td className="muted">{pending.includes(item)?item.impact:'—'}</td><td><Link>详情</Link></td></tr>)}</Table>:<Empty>此处暂无待办</Empty>}</Panel></div>
}
export function DocModal({id}){
  const {data,record,save,upload,readOnly}=useApp()
  const original=data.docs.find(item=>item.id===id)
  const [item,setItem]=useState(original||{scope:'ABC',status:'待补',history:[]})
  const [attachment,setAttachment]=useState(null)
  const field=fieldsFor(item,setItem)
  const reviewed=item.status==='已复核'
  const apply=async()=>{
    if(reviewed && (!item.supplier?.trim()||!item.reviewer?.trim()||item.supplier.trim()===item.reviewer.trim()))throw new Error('供数人与复核人需分别填写，不能自审')
    if(reviewed && !attachment && !item.file && !item.locator?.trim())throw new Error('请填写来源定位或附上原件')
    if(['不适用','已退回'].includes(item.status)&&!item.note?.trim())throw new Error('请注明不适用或退回原因')
    const file=attachment?await upload(attachment):item.file
    const updated={...item,id:id||crypto.randomUUID(),file,history:[{state:item.status,owner:item.owner,reviewer:item.reviewer,note:item.note,file,locator:item.locator,date:localDay()},...item.history]}
    return save({...data,docs:id?data.docs.map(row=>row.id===id?updated:row):[updated,...data.docs]},'资料'+item.status+' · '+item.title)
  }
  const fileLink=file=><a href={'/api/file?project='+record.id+'&file='+file.file}>{file.name}</a>
  return <Modal title={original?.title||'新增资料需求'} hint={original?.fields} wide onSubmit={readOnly?null:apply}>
    {original?.source&&<Note>参考原件　{original.source}　·　{original.scale}<br/>{original.impact}</Note>}
    <fieldset disabled={readOnly}><FormRow>{!id&&<>{field('title','资料名称',{required:true})}{field('fields','所需字段')}{field('impact','缺项影响',{wide:true})}</>}
    {field('scope','适用方案',{options:scopeOptions})}{field('status','核对结果',{options:['待补','待复核','已复核','已退回','不适用']})}
    {field('owner','负责人',{required:true})}{field('deadline','补件期限',{type:'date',required:item.status==='已退回'})}{field('supplier','供数人',{required:reviewed})}{field('reviewer','复核人',{required:reviewed})}
    {field('locator','来源及页码 / 行列')}{field('expiry','凭证有效至',{type:'date'})}{field('note','处理说明或退回原因',{wide:true})}
    {!PUBLIC_DEMO&&!readOnly&&<label className="filebox wide">脱敏原件 · 最大 10 MB<input type="file" accept=".pdf,.docx,.csv,.xlsx,.jpg,.jpeg,.png" onChange={event=>setAttachment(event.target.files[0])}/></label>}</FormRow></fieldset>
    {item.file&&<p>当前原件　{fileLink(item.file)}</p>}{item.history.map((entry,index)=><div className="source" key={index}>{entry.date} · {entry.state} · {entry.reviewer||entry.owner}　{entry.note}　{entry.file&&fileLink(entry.file)}</div>)}
  </Modal>
}
export function Gates(){
  const {data,open,readOnly}=useApp()
  const [key,setKey]=useState('C')
  const rows=data.conditions.filter(item=>item.key===key)
  const pending=rows.filter(item=>!['通过','不适用'].includes(gateStatus(item,data.asOf)))
  return <div className="stack"><Panel title="实施条件核验" extra={!readOnly&&<Button icon={Plus} onClick={()=>open('gate',{key})}>添加事项</Button>}><div className="toolbar"><Tabs value={key} onChange={setKey} items={keys.map(key=>[key,key+' '+names[key]])}/><span>{rows.length?'共 '+rows.length+' 项，未结 '+pending.length+' 项':'尚未登记'}</span></div>
  {rows.length?<Table headers={['类别','实施节点','事项','状态','确认依据','负责人','复核人','']}>{rows.map(item=><tr key={item.id} className="linked" onClick={()=>open('gate',{key,item})}><td>{item.category}</td><td>{item.stage}</td><td><b>{item.name}</b><small>{item.note}</small></td><td><Badge>{gateStatus(item,data.asOf)}</Badge></td><td>{item.proof||'待补凭证'}<small>{item.expiry&&'有效至 '+item.expiry}</small></td><td>{item.owner}<small>{item.due}</small></td><td>{item.reviewer||'—'}</td><td><Link>{readOnly?'查看':'核验'}</Link></td></tr>)}</Table>:<Empty>未登记条件，不能据此确认放行。</Empty>}</Panel><Note>工程交付、复业、品牌挂牌分别核验。通过须有凭证，不适用须说明理由。试算结果不授予开工或营业许可。</Note></div>
}
export function GateModal({value}){
  const {data,record,readOnly,save,upload}=useApp()
  const [item,setItem]=useState(value.item||{key:value.key,category:'权属',state:'待核'})
  const [file,setFile]=useState(null)
  const field=fieldsFor(item,setItem)
  const required=['通过','不适用'].includes(item.state)
  const submit=async()=>{
    const attachment=file?await upload(file):item.attachment
    const next={...item,id:item.id||crypto.randomUUID(),attachment}
    return save({...data,conditions:item.id?data.conditions.map(row=>row.id===item.id?next:row):[...data.conditions,next]},'核验'+value.key+' · '+item.name)
  }
  return <Modal title={'实施条件 · '+names[value.key]} onSubmit={!readOnly&&submit}><fieldset disabled={readOnly}><FormRow>{field('category','类别',{options:categories})}{field('stage','实施节点',{required:true})}{field('name','事项',{required:true})}{field('state','核验状态',{options:['待核','通过','不通过','不适用']})}{field('owner','负责人',{required:true})}{field('due','处理期限',{type:'date'})}{field('reviewer','专业复核人',{required})}{field('expiry','有效至',{type:'date'})}{field('proof',item.state==='不适用'?'不适用理由':'凭证编号或定位',{wide:true,required})}{field('note','整改或补件要求',{wide:true})}
  {!PUBLIC_DEMO&&!readOnly&&<label className="filebox wide">附加脱敏凭证<input type="file" onChange={event=>setFile(event.target.files[0])}/></label>}</FormRow></fieldset>{item.attachment&&<a href={'/api/file?project='+record.id+'&file='+item.attachment.file}>下载凭证</a>}</Modal>
}
export function Library(){
  const {data,open}=useApp()
  const [query,setQuery]=useState(''),[section,setSection]=useState(''),[filter,setFilter]=useState('全部')
  const sections=[...new Set(library.map(row=>row[2]))]
  const rows=library.filter(row=>(!section||row[2]===section)&&row.join(' ').toLowerCase().includes(query.toLowerCase().trim())&&(filter==='全部'||(filter==='最低资料'?row[7]:(data.reviews[row[0]]?.state||'未选用')===filter)))
  return <Panel title="审查索引" hint={sections.length+' 个维度 · '+library.length+' 项'+(library[0][3]?'审查要点':'示例要点')+' · '+library.filter(row=>row[7]).length+' 项列有最低资料'} extra={<Badge tone="green">筛选结果 {rows.length} 项</Badge>}>
    <div className="toolbar wrap"><div className="search"><Search size={16}/><input placeholder="搜索编号、名称或依据" aria-label="搜索审查库" value={query} onChange={event=>setQuery(event.target.value)}/></div><select aria-label="审查维度" value={section} onChange={event=>setSection(event.target.value)}><option value="">全部维度</option>{sections.map(section=><option key={section}>{section}</option>)}</select><Tabs items={['全部','最低资料','已启用','不适用','未选用']} value={filter} onChange={setFilter}/></div>
    {rows.length?<Table headers={['编号','审查项','维度','用途',library[0][3]?'原文页':'来源','选用状态','']}>{rows.map(([id,name,group,page,use,applicable,sources,minimum])=><tr className="linked" key={id} onClick={()=>open('factor',id)}><td className="muted">{id}</td><td><b>{name}</b>{minimum&&<small className="pos">含最低资料</small>}</td><td>{group}</td><td>{use}</td><td>{page?'第 '+page+' 页':'演示示例'}</td><td><Badge>{data.reviews[id]?.state||'未选用'}</Badge></td><td><Link>查看</Link></td></tr>)}</Table>:<Empty>没有匹配项，请调整筛选条件。</Empty>}
  </Panel>
}
export function FactorModal({id}){
  const {data,save,readOnly}=useApp()
  const [factor,name,group,page,use,applicable,sources,minimum,basis]=library.find(row=>row[0]===id)
  const [item,setItem]=useState(data.reviews[id]||{state:'未选用',owner:data.owner})
  const field=fieldsFor(item,setItem)
  const [task,setTask]=useState(false)
  const apply=()=>{
    const docs=task?[{id,owner:item.owner,title:id+' '+name,fields:minimum||sources,impact:basis,scope:'ABC',deadline:item.due,status:'待补',history:[]},...data.docs]:data.docs
    return save({...data,docs,reviews:{...data.reviews,[id]:item}},'审查项'+item.state+' · '+id)
  }
  return <Modal title={id+' · '+name} hint={page?group+'　《旧酒店改造审查要点》第 '+page+' 页':group+' · 示例审查项'} onSubmit={!readOnly&&apply}>
  {Object.entries({'用途':use,'适用情况':applicable,'查阅资料':sources,'最低资料':minimum,'判断依据':basis}).map(([label,text])=>text&&<div className="source" key={label}><b>{label}</b><p>{text}</p></div>)}
  <fieldset disabled={readOnly}><FormRow>{field('state','项目选用',{options:['未选用','已启用','不适用']})}{field('owner','负责人',{required:true})}{field('note','判断记录或不适用理由',{wide:true,required:item.state==='不适用'})}{item.state==='已启用'&&!data.docs.some(row=>row.id===id)&&<><label className="check"><input type="checkbox" checked={task} onChange={event=>setTask(event.target.checked)}/>加入资料索取单</label>{task&&field('due','补件期限',{type:'date',required:true})}</>}</FormRow></fieldset></Modal>
}
