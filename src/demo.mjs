import {makeProject,validateProject} from './project.mjs'
import {calculate,localDay} from './engine.mjs'
import {reportHTML} from '../report-html.mjs'

const storeKey='boheng-hotel-demo-v1'
const timestamp=()=>new Date().toISOString()

function createRecord(id,data){
  const updated=timestamp()
  return {id,data,revision:1,updated,history:[],events:[{id:1,revision:1,action:'建立项目',created:updated}]}
}
function snapshot(record,title,sequence){
  const data={...record.data,asOf:localDay(),calculation:calculate(record.data)}
  record.history.unshift({id:sequence,revision:record.revision,title,created:record.updated,data})
  return sequence
}
function initial(){
  const project=createRecord(1,makeProject({},true))
  snapshot(project,'原始报价 · 样本 S',1)
  return {sequence:1,projects:[project]}
}
function persist(state){
  try{sessionStorage.setItem(storeKey,JSON.stringify(state))}
  catch{throw new Error('标签页存储空间不足，请导出报告后重置演示。')}
}
function read(){
  const raw=sessionStorage.getItem(storeKey)
  if(raw)return JSON.parse(raw)
  const state=initial()
  persist(state)
  return state
}
function workspace(state,project,version){
  const saved=version?project.history.find(entry=>entry.id===version):null
  if(version&&!saved)throw new Error('找不到该快照')
  const {data,revision}=saved||project
  return {id:project.id,data,version,revision,updated:saved?.created||project.updated,title:saved?.title,
    projects:state.projects.map(({id,data})=>({id,name:data.name,topic:data.topic})),
    versions:project.history.map(({id,title,revision,created})=>({id,title,revision,created})),events:project.events}
}
function printRecord(record){
  const frame=document.createElement('iframe')
  frame.title='打印决策单'
  frame.style.cssText='position:fixed;width:794px;height:1123px;left:-2000px;top:0;border:0'
  frame.onload=()=>{
    const sheet=frame.contentDocument
    const article=sheet.querySelector('article')
    if(article.offsetHeight>1110)sheet.body.className='dense'
    article.style.zoom=String(Math.min(1,1108/article.offsetHeight))
    frame.contentWindow.addEventListener('afterprint',()=>setTimeout(()=>frame.remove(),500),{once:true})
    frame.contentWindow.print()
  }
  frame.srcdoc=reportHTML(record)
  document.body.append(frame)
}
export async function demoRequest(path,input){
  if(path==='reset'){
    const state=initial()
    persist(state)
    return workspace(state,state.projects[0],0)
  }
  const [route,query]=path.split('?')
  const params=new URLSearchParams(query)
  const state=read()
  if(route==='create'){
    const project=createRecord(state.projects.length+1,makeProject(input))
    const issue=validateProject(project.data)
    if(issue)throw new Error(issue)
    state.projects.push(project)
    persist(state)
    return workspace(state,project,0)
  }
  const id=Number(params.get('project')||1)
  const version=Number(params.get('version')||0)
  const project=state.projects.find(item=>item.id===id)
  if(!project)throw new Error('找不到演示项目')
  const record=workspace(state,project,version)
  if(route==='project')return record
  if(route==='save'){
    if(version)throw new Error('会议快照只读')
    const {data,action,lock,revision,copyFrom}=input
    if(revision!==project.revision)throw Object.assign(new Error('工作稿已经变化，请重新加载。'),{status:409})
    const issue=validateProject(data)
    if(issue)throw new Error(issue)
    if(copyFrom)snapshot(project,'复制试算前 · R'+revision,++state.sequence)
    project.data=data
    project.updated=timestamp()
    project.revision++
    project.events.unshift({id:project.revision,revision:project.revision,action,created:project.updated})
    const locked=lock?snapshot(project,lock,++state.sequence):0
    persist(state)
    return workspace(state,project,locked)
  }
  if(route==='pdf')return printRecord(record)
  if(route==='book'||route==='requests'){
    const {exportBook}=await import('../workbook.mjs')
    const bytes=await exportBook(record,route==='requests')
    return new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
  }
  throw new Error('公开演示仅使用模拟数据，请在本机版处理原件。')
}
