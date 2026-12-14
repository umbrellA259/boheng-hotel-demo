import {useEffect,useState,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {ChartNoAxesCombined,LayoutDashboard,Columns3,HardHat,ClipboardCheck,FolderOpen,LibraryBig,CalendarClock,ChevronDown,ChevronRight,ChevronsUpDown,Building2,FileDown,FileSpreadsheet,FileText,Settings2,Plus,LockKeyhole,History,Menu,X,Check,PenLine,Save,RotateCcw,Monitor,WalletCards,ArrowLeft} from 'lucide-react'
import {calculate,valid} from './engine.mjs'
import {pendingDocs,validateProject} from './project.mjs'
import {Context,Button,Drop,Badge,request,downloadFile,stamp,Note,Modal} from './ui.jsx'
import {Decision,Trace} from './Decision.jsx'
import {Cash,Plans,ActionModal,FundModal,PlanModal,QuickPlans} from './Finance.jsx'
import {Works,QuoteModal,ClosureModal} from './Works.jsx'
import {Documents,Library,Gates,FactorModal,GateModal,DocModal} from './Review.jsx'
import {Operations,ImportModal,ReviewModal} from './Operations.jsx'
import {Meetings,Settings,MeetingModal,DiffModal} from './Meetings.jsx'
import './style.css'
import './forms.css'
import './refine.css'
const projectStorage=PUBLIC_DEMO?sessionStorage:localStorage
const lastProject=PUBLIC_DEMO?'boheng-demo-project':'bohengProject'
const nav=[['decision','决策摘要',LayoutDashboard,Decision],['plans','方案对比',Columns3,Plans],['cash','现金与回报',WalletCards,Cash],['gates','实施条件',ClipboardCheck,Gates],['docs','资料核对',FolderOpen,Documents],['ops','经营基线',ChartNoAxesCombined,Operations],['works','工程与封房',HardHat,Works],['library','审查库',LibraryBig,Library],['meetings','会议与版本',History,Meetings]]
function App(){
  const [record,setRecord]=useState(null),[trial,setTrial]=useState(null),[modal,setModal]=useState(null)
  const [page,setPage]=useState('decision'),[busy,setBusy]=useState(false),[toast,setToast]=useState(''),[failure,setFailure]=useState(''),[menu,setMenu]=useState(false)
  const timer=useRef(null)
  const notify=text=>{clearTimeout(timer.current);setToast(text);timer.current=setTimeout(()=>setToast(''),3500)}
  const open=(type,value)=>setModal({type,value}),close=()=>setModal(null)
  const reset=()=>setTrial(null)
  const go=next=>{setPage(next);close();setMenu(false);window.scrollTo(0,0)}
  const replace=next=>{setToast('');setRecord(next);reset();close();setFailure('');projectStorage.setItem(lastProject,String(next.id))}
  async function load(id,version=0,force=false){
    if(trial&&!force&&!window.confirm('切换将放弃本次未保存的试算，继续吗？'))return
    setBusy(true)
    try{const next=await request('project?project='+id+'&version='+version);replace(next);go('decision')}
    catch(error){if(!record&&id!==1)return load(1);setFailure(error.message)}finally{setBusy(false)}
  }
  useEffect(()=>{load(Number(projectStorage.getItem(lastProject))||1)},[])
  useEffect(()=>{if(!trial)return;function guard(event){event.preventDefault();event.returnValue=''}window.addEventListener('beforeunload',guard);return()=>window.removeEventListener('beforeunload',guard)},[trial])
  async function createProject(input){
    if(trial&&!window.confirm('切换到新项目将放弃当前试算，继续吗？'))return
    setBusy(true);try{replace(await request('create',input));go('decision');open('settings')}finally{setBusy(false)}
  }
  if(!record)return <div className="loading">{failure||'正在读取本地项目…'}{failure&&<Button onClick={()=>load(1)}>重试</Button>}</div>
  const readOnly=!!record.version
  const data=trial?{...record.data,plans:{...record.data.plans,C:trial}}:record.data
  const result=data.calculation||calculate(data)
  const query='?project='+record.id+'&version='+record.version+'&revision='+record.revision
  const changePlan=(key,patch)=>{if(!readOnly&&!busy){const next={...data.plans[key],...patch};setTrial(JSON.stringify(next)===JSON.stringify(record.data.plans.C)?null:next)}}
  const copyVersion=async()=>{
    const work=await request('project?project='+record.id)
    const restored={...work.data,plans:data.plans,term:data.term,rate:data.rate,rateSource:data.rateSource,subject:data.subject,start:data.start,cash:data.cash,budget:data.budget,floor:data.floor,funding:data.funding,meeting:null}
    setBusy(true)
    try{
      const saved=await request('save?project='+record.id,{data:restored,revision:work.revision,copyFrom:record.version,action:'按 V'+record.version+' 复制测算参数'})
      replace(saved);go('decision');notify('已创建试算工作稿 R'+saved.revision)
    }finally{setBusy(false)}
  }
  const save=async(next,action,lock)=>{
    if(readOnly)throw new Error('快照只读')
    const issue=validateProject(next);if(issue)throw new Error(issue)
    if(trial&&!lock&&!action.startsWith('更新方案')&&action!=='保存现场试算'&&!window.confirm('同时保存当前局改试算？'))return
    setBusy(true)
    try{
      const saved=await request('save'+query,{data:{...next,meeting:lock?next.meeting:null},revision:record.revision,action,lock})
      replace(saved);if(lock)go('meetings');notify(lock?'已锁定为 V'+saved.version:(PUBLIC_DEMO?'已保存至本标签页 · R':'已保存到本机 · R')+saved.revision)
    }catch(error){if(error.status===409){close();setFailure(error.message);return}throw error}finally{setBusy(false)}
  }
  const saveTrial=()=>save(data,'保存现场试算').catch(error=>notify(error.message))
  const upload=file=>request('upload'+query+'&name='+encodeURIComponent(file.name),file)
  async function exportFile(kind){
    if(trial&&kind!=='template'){notify('请先保存或重置现场试算，再导出一致版本');return}
    if(busy)return
    setBusy(true)
    try{
      const blob=await request(kind+query)
      if(PUBLIC_DEMO&&kind==='pdf')return
      const title={pdf:'决策单.pdf',book:'现金复算.xlsx',template:'月报模板.xlsx',requests:'资料索取单.xlsx'}[kind]
      downloadFile(blob,data.name+'-'+(readOnly?'V'+record.version:'R'+record.revision)+'-'+title);notify('已生成'+title)
    }catch(error){notify(error.message)}finally{setBusy(false)}
  }
  const {type,value}=modal||{}
  const dialogs={reuse:<Modal title="从快照复制测算参数" onSubmit={copyVersion} submit="复制到工作稿"><Note tone="warn">将用 V{record.version} 的三案参数、持有期、折现率、起算日、预算、现金及融资替换当前工作稿的对应内容。现有工作稿会先自动留档。</Note><p>保留当前的月报、凭证、实施条件和封房记录。历史快照保持只读，本次决定重新记录。</p></Modal>,quick:<QuickPlans/>,settings:<Settings key="settings"/>,create:<Settings key="create" create/>,plan:<PlanModal code={value}/>,fund:<FundModal index={value}/>,action:<ActionModal index={value}/>,quote:<QuoteModal/>,closure:<ClosureModal value={value}/>,trace:<Trace focus={value}/>,meeting:<MeetingModal/>,lock:<MeetingModal quick/>,diff:<DiffModal id={value}/>,gate:<GateModal value={value}/>,doc:<DocModal id={value}/>,factor:<FactorModal id={value}/>,month:<ImportModal manual/>,import:<ImportModal/>,review:<ReviewModal id={value}/>}
  const [,title,,Page]=nav.find(([id])=>id===page)
  const company='HT-'+String(record.id).padStart(3,'0')
  return <Context.Provider value={{record,data,result,open,close,go,readOnly,save,load,upload,createProject,exportFile,trial,reset,changePlan,saveTrial,busy,notify}}>
    <aside className={menu?'show':''}>
      <div className="brand"><img width="35" height="35" src="./icon.svg"/><div>泊衡<span>酒店改造决策</span></div><button className="mobile iconbtn" onClick={()=>setMenu(false)}><X size={20}/></button></div>
      <Drop button={<button className="project"><Building2 size={18}/><span>{data.name}</span><ChevronsUpDown size={16}/></button>}>
        {record.projects.map(project=><button key={project.id} onClick={()=>load(project.id)}><Building2 size={15}/>{project.name}{project.id===record.id&&<Check size={14}/>}</button>)}<button onClick={()=>open('create')}><Plus size={16}/>新建项目</button>
      </Drop>
      <nav>{nav.map(([id,label,Icon],index)=><div key={id}>{[0,4,8].includes(index)&&<h5>{({0:'投资评审',4:'项目底稿',8:'留档'})[index]}</h5>}<button className={page===id?'selected':''} onClick={()=>go(id)}><Icon size={18}/>{label}{id==='docs'&&pendingDocs(data).length>0&&<small>{pendingDocs(data).length}</small>}</button></div>)}</nav>
      <div className="sidefoot">{PUBLIC_DEMO&&<button onClick={async()=>{if(window.confirm('重置本标签页中的所有演示项目、改价和快照？')){replace(await request('reset'));go('decision');notify('已恢复演示项目')}}}><RotateCcw size={18}/>重置演示</button>}<button onClick={()=>open('settings')}><Settings2 size={18}/>项目设置</button><div className="profile"><span>{data.owner.slice(0,1)}</span><div><b>{data.owner}</b><small>项目负责人</small></div></div></div>
    </aside>
    {menu&&<div className="shade" onClick={()=>setMenu(false)}/>}
    <main><div className="topbar"><button className="iconbtn mobile" onClick={()=>setMenu(true)} aria-label="展开导航"><Menu size={21}/></button><span className="crumb">项目工作台</span><ChevronRight size={14}/><b>{data.name}</b><Badge tone={data.sample?'sand':'gray'}>{PUBLIC_DEMO?'公开演示':data.sample?'模拟数据':company}</Badge><div className="spacer"/><span className="local"><i/>{busy?'正在处理':readOnly?'快照只读':trial?'试算未保存':PUBLIC_DEMO?'仅存本标签页':'已保存至本机'}</span><div className="vline"/><Drop button={<button className="version">{readOnly?<LockKeyhole size={14}/>:<History size={15}/>}{readOnly?'V'+record.version+' 快照':'工作稿 R'+record.revision}<ChevronDown size={14}/></button>}>
    <button onClick={()=>load(record.id)}>当前工作稿</button>{record.versions.map(row=><button key={row.id} onClick={()=>load(record.id,row.id)}>V{row.id}　{row.title}</button>)}<button onClick={()=>go('meetings')}>管理版本</button></Drop></div>
    <div className="content"><div className="pagehead"><div><h1>{title}{page==='decision'&&<Badge tone="orange">有条件试算</Badge>}</h1><p>{data.topic}<span>·</span>{data.start?data.start.replaceAll('-','.')+' 起算':'起算日待补'}<span>·</span>{data.subject||'现金归属待核'}</p></div>
      <div className="actions"><Drop button={<Button icon={FileDown} disabled={busy}>导出报告<ChevronDown size={14}/></Button>}><button onClick={()=>exportFile('pdf')}><FileText size={16}/>{PUBLIC_DEMO?'打印 / 另存 PDF':'一页决策单 PDF'}</button><button onClick={()=>exportFile('book')}><FileSpreadsheet size={16}/>现金复算 Excel</button><button onClick={()=>exportFile('requests')}><FileSpreadsheet size={16}/>资料索取单 Excel</button></Drop>
        {readOnly?<Button kind="primary" icon={ArrowLeft} onClick={()=>load(record.id)}>返回工作稿</Button>:<Button kind="primary" icon={PenLine} onClick={()=>open('meeting')}>记录决议</Button>}
      </div></div>
      {failure&&<Note tone="warn">{failure}　<LinkButton onClick={()=>load(record.id,0,true)}>重新加载</LinkButton></Note>}
      {readOnly&&<div className="strip"><LockKeyhole size={15}/>V{record.version}　{record.title} · 锁定于 {stamp(record.updated)}<span className="spacer"/><LinkButton onClick={()=>open('reuse')}>复制试算</LinkButton><LinkButton onClick={()=>open('diff',record.version)}>对比工作稿</LinkButton></div>}
      {trial&&page!=='decision'&&<div className="strip">当前展示未保存的试算<span className="spacer"/><LinkButton onClick={reset}>重置</LinkButton><LinkButton onClick={saveTrial}>保存试算</LinkButton></div>}
      <Page key={record.id+'-'+record.version+'-'+page}/><div className="foot">{company}　·　{data.rule}　·　{PUBLIC_DEMO?'仅供演示，请勿填写真实资料。关闭标签页后数据清除。':data.sample?'合成样本，仅用于流程演示':'条件试算，须经专业复核'}<span>泊衡工作台　0.1</span></div>
    </div></main>
    {modal&&dialogs[type]}{toast&&<div className="toast" role="status">{toast}</div>}
  </Context.Provider>
}
const LinkButton=({children,onClick})=><button className="link" onClick={onClick}>{children}</button>
createRoot(document.getElementById('root')).render(<App/>)
