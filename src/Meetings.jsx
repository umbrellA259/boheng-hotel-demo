import {useState,useEffect} from 'react'
import {Plus,LockKeyhole,Copy,ArrowRight,GitCompareArrows} from 'lucide-react'
import {names,keys,valid,money,signed,calculate,advice,localDay} from './engine.mjs'
import {Button,Badge,Panel,Table,Link,Empty,Note,Stats,Modal,Field,FormRow,fieldsFor,useApp,stamp,request} from './ui.jsx'
export function Settings({create=false}){
  const {data,save,createProject,readOnly}=useApp()
  const [form,setForm]=useState(create?{}:data)
  const field=fieldsFor(form,setForm)
  const amount={type:'number',unit:'万元'}
  const apply=()=>create?createProject(form):save(form,'修改项目与业主约束')
  return <Modal title={create?'新建评审项目':'项目与业主约束'} hint={create?'仅需三项即可建档，未知金额与期限保留为空。':'金额单位为万元，使用月有效折现率。留空代表待核。'} wide={!create} onSubmit={!create&&readOnly?null:apply} submit={create?'创建项目':'保存设置'}>
    <fieldset disabled={!create&&readOnly}><FormRow>{field('name','酒店名称',{required:true,maxLength:35,placeholder:'填写门店全称'})}{field('owner','负责人',{required:true,maxLength:24,placeholder:'项目经理'})}{field('topic','本次评审议题',{required:true,maxLength:55,wide:true,placeholder:'例如，是否批准客房样板层改造'})}
    {!create&&<>{field('subject','项目现金归属')}{field('start','起算日',{type:'date'})}{field('term','可执行持有期',{type:'number',step:1,min:1,max:120,unit:'个月'})}{field('rooms','客房总量',{type:'number',min:0,step:1,unit:'间'})}{field('cash','期初可动用现金',amount)}{field('restricted','受限资金（不计入）',amount)}{field('floor','最低现金余额',amount)}{field('budget','投入预算上限',{...amount,min:0})}{field('rate','月有效折现率',{type:'number',unit:'%'})}{field('rateSource','折现依据')}{field('blockStart','禁封起始日',{type:'date'})}{field('blockEnd','禁封截止日',{type:'date'})}{field('maxClosed','每日封房上限',{type:'number',step:1,unit:'间',min:0})}</>}</FormRow></fieldset>
  </Modal>
}
export function MeetingModal({quick}){
  const {data,record,save,result}=useApp()
  const [form,setForm]=useState({title:quick?'评审留档 R'+record.revision:'评审会 · '+localDay(),owner:data.owner,decision:'补充资料后复议'})
  const field=fieldsFor(form,setForm)
  const submit=()=>{
    const {title,...meeting}=form
    return save({...data,meeting:quick?null:{...meeting,date:localDay()}},quick?'锁定评审版本':'记录会议决定',title)
  }
  return <Modal title={quick?'锁定当前版本':'记录会议决定'} hint="保存后将生成只读快照，后续调整保留在工作稿。" onSubmit={submit} submit="保存并锁定" wide={!quick}>
    <Note>{advice(data,result).join('。')}</Note>
    <FormRow>{field('title','会议版本名称',{required:true,wide:true,maxLength:55})}{!quick&&<>{field('decision','本次决定',{options:['补充资料后复议','先行运营试点','缩小试点','退回重议报价','维持现状','提交专业审查','暂缓项目']})}{field('chair','决定人',{required:true,maxLength:24})}{field('reason','决定理由',{type:'textarea',wide:true,required:true,maxLength:120})}{field('owner','执行负责人',{required:true,maxLength:24})}{field('due','完成期限',{type:'date',required:true})}{field('threshold','复议门槛或下一步条件',{wide:true,required:true,maxLength:110})}</>}</FormRow>
  </Modal>
}
export function Meetings(){
  const {data,record,readOnly,open,load}=useApp()
  const meeting=data.meeting
  return <div className="stack">{meeting&&<Panel title={meeting.decision} extra={<Badge tone="green">已记录</Badge>}><div className="inside"><p>{meeting.reason}</p><p>复议条件　{meeting.threshold}</p><p className="muted">决定人 {meeting.chair}　负责人 {meeting.owner}　完成期限 {meeting.due}</p></div></Panel>}
    <Panel title="会议快照" hint="每次锁定独立存档，包含当时的现金底稿、证据状态和评审意见。" extra={!readOnly&&<Button icon={LockKeyhole} onClick={()=>open('lock')}>锁定当前版本</Button>}>{record.versions.length?<Table headers={['编号','版本名称','源工作稿','锁定时间','操作']}>{record.versions.map(row=><tr key={row.id}><td>V{row.id}</td><td><b>{row.title}</b>{row.id===record.version&&<Badge>正在查看</Badge>}</td><td>R{row.revision}</td><td>{stamp(row.created)}</td><td><div className="actions"><Link onClick={()=>load(record.id,row.id)}>打开快照</Link><Link onClick={()=>open('diff',row.id)}>与工作稿比较</Link></div></td></tr>)}</Table>:<Empty>保存会议决定或锁定工作稿后，可在此重放</Empty>}</Panel>
    <Panel title="操作记录" extra={<span className="muted">最近 100 条</span>}><Table headers={['工作稿','操作','时间']}>{record.events.map(row=><tr key={row.id}><td>R{row.revision}</td><td>{row.action}</td><td>{stamp(row.created)}</td></tr>)}</Table></Panel>
  </div>
}
export function DiffModal({id}){
  const {record}=useApp()
  const [rows,setRows]=useState(null),[message,setMessage]=useState('加载中…')
  useEffect(()=>{const path='project?project='+record.id;Promise.all([request(path+'&version='+id),request(path)]).then(([past,current])=>{
    const first=past.data,second=current.data
    const before=first.calculation,after=calculate(second)
    const list=[]
    for(const [key,label] of Object.entries({term:'持有期',rate:'月折现率 %',cash:'期初现金',floor:'现金底线',budget:'预算',subject:'现金归属',rooms:'客房总量',start:'起算日'}))if(first[key]!==second[key])list.push([label,first[key],second[key]])
    for(const code of keys){
      for(const [key,label] of Object.entries({cost:'总投入',duration:'过渡期',early:'过渡期月现金',steady:'稳定月现金',source:'依据',payment:'付款方式',basis:'口径'}))if(first.plans[code][key]!==second.plans[code][key])list.push([code+' '+label,first.plans[code][key],second.plans[code][key]])
      list.push([code+' 最低现金',money(before[code].low),money(after[code].low)])
    }
    for(const pair of ['BA','CA','CB'])list.push([pair[0]+' − '+pair[1]+' 净现值',signed(before[pair].npv),signed(after[pair].npv)])
    for(const [key,label] of Object.entries({conditions:'实施条件',funding:'其他收付',months:'采纳月报',docs:'资料核对',closures:'封房安排'}))if(JSON.stringify(first[key])!==JSON.stringify(second[key]))list.push([label,'已存档','有变更'])
    setRows(list)
  }).catch(error=>setMessage(error.message))},[id])
  return <Modal title={'V'+id+' 与已保存工作稿'} hint="列示关键输入变动与三路计算结果，金额单位为万元。" wide>{rows?<Table headers={['项目','锁定版','当前工作稿']}>{rows.map(([label,first,second])=><tr key={label}><td>{label}</td><td>{first??'待核'}</td><td className={first!==second?'pos':''}>{second??'待核'}</td></tr>)}</Table>:<p>{message}</p>}</Modal>
}
