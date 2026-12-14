import {useState,useEffect,useRef,createContext,useContext} from 'react'
import {X,ChevronRight,LoaderCircle,AlertCircle,Check,LockKeyhole,ArrowRight,Inbox} from 'lucide-react'
import {numeric,money,names} from './engine.mjs'
export const Context=createContext(null)
export const useApp=()=>useContext(Context)
export const stamp=date=>new Date(date).toLocaleString('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).replaceAll('/','.')
export async function request(path,input){
  if(PUBLIC_DEMO){
    const {demoRequest}=await import('./demo.mjs')
    return demoRequest(path,input)
  }
  const result=await fetch('/api/'+path,input?{method:'POST',headers:{'X-Workbench':'local'},body:input instanceof File ? input : JSON.stringify(input)}:{})
  if(!result.ok) {const error=new Error((await result.json()).error);error.status=result.status;throw error}
  return result.headers.get('Content-Type')?.includes('json') ? result.json() : result.blob()
}
export function downloadFile(blob,name){
  const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
export const Button=({icon:Icon,kind='',children,className='',...attrs})=><button type="button" className={'btn '+kind+' '+className} {...attrs}>{Icon&&<Icon size={16}/>}{children}</button>
export const Link=({children,arrow=true,...attrs})=><button type="button" className="link" {...attrs}>{children}{arrow&&<ChevronRight size={15}/>}</button>
export function Badge({children,tone}){
  const style=tone || (['通过','已复核','已采用','已完成','已启用'].includes(children)?'green':['退回','已退回','不通过','已过期','超限'].includes(children)?'red':['待核','待补','待复核','待处理','有条件试算'].includes(children)?'orange':'gray')
  return <span className={'badge '+style}>{children}</span>
}
export const Plan=({code,short=false})=><span className="plan"><b className={'letter '+code}>{code}</b>{!short&&names[code]}</span>
export function Panel({title,icon:Icon,extra,children,className='',hint}){
  return <section className={'panel '+className}>{title&&<div className="panel-head"><div><h3>{Icon&&<Icon size={18}/>}{title}</h3>{hint&&<p className="hint">{hint}</p>}</div>{extra}</div>}{children}</section>
}
export function Table({headers,children,align='',className=''}){
  return <div className="tablewrap"><table className={className}><thead><tr>{headers.map((header,index)=><th key={index} style={{textAlign:align[index]==='r'?'right':align[index]==='c'?'center':'left'}}>{header}</th>)}</tr></thead><tbody>{children}</tbody></table></div>
}
export function Field({label,value,onChange,unit,options,wide=false,type='text',placeholder='待补',hint,...attrs}){
  const props={value:value??'',onChange:event=>onChange(type==='number'&&!options?numeric(event.target.value):event.target.value),placeholder,...attrs}
  return <label className={'field '+(wide?'wide':'')}><span>{label}{attrs.required&&<i> *</i>}</span><div className="control">{options ? <select {...props}>{options.map(option=>Array.isArray(option)?<option value={option[0]} key={option[0]}>{option[1]}</option>:<option key={option}>{option}</option>)}</select> : type==='textarea'?<textarea rows={3} {...props}/>:<input type={type} step={type==='number'?'any':undefined} {...props}/>}{unit&&<small>{unit}</small>}</div>{hint&&<small>{hint}</small>}</label>
}
export const fieldsFor=(values,setValues)=>(field,label,opts={})=><Field key={field} label={label} value={values[field]} onChange={value=>setValues({...values,[field]:value})} {...opts}/>
export function Tabs({items,value,onChange}){return <div className="tabs">{items.map(entry=>{const [id,label]=Array.isArray(entry)?entry:[entry,entry];return <button key={id} type="button" className={id===value?'active':''} onClick={()=>onChange(id)}>{label}</button>})}</div>}
export function Modal({title,hint,children,onSubmit,submit='保存',wide,footer,disabled=false}){
  const {close,busy,readOnly}=useApp()
  const ref=useRef(null)
  const [error,setError]=useState('')
  useEffect(()=>{const dialog=ref.current;dialog.showModal();return()=>dialog.close()},[])
  const handle=async event=>{event.preventDefault();setError('');if(!onSubmit||busy||disabled)return;try{await onSubmit()}catch(issue){setError(issue.message)}}
  return <dialog ref={ref} onCancel={event=>{event.preventDefault();if(!busy)close()}} className={wide?'large':''} aria-label={title}><form onSubmit={handle}><header><div><h2>{title}</h2>{hint&&<p>{hint}</p>}</div><button className="iconbtn" type="button" aria-label="关闭" disabled={busy} onClick={close}><X size={20}/></button></header><div className="dialogbody">{children}</div>{error&&<div className="form-error"><AlertCircle size={16}/>{error}</div>}<footer>{footer}<span className="spacer"/><Button disabled={busy} onClick={close}>{onSubmit?'取消':'关闭'}</Button>{onSubmit&&<Button type="submit" kind="primary" disabled={busy||disabled} icon={busy?LoaderCircle:Check}>{submit}</Button>}</footer></form></dialog>
}
export const Empty=({children})=><div className="empty"><Inbox size={25}/>{children}</div>
export const Note=({children,tone=''})=><div className={'note '+tone}><AlertCircle size={16}/><div>{children}</div></div>
export function Stats({items}){return <div className="stats">{items.map(([label,value,unit,tone])=><div key={label}><span>{label}</span><strong className={tone}>{value}{value!=='待核'&&value!=='待补'&&<small>{unit}</small>}</strong></div>)}</div>}
export const FormRow=({children})=><div className="formgrid">{children}</div>
export function Drop({button,children}){
  const [open,setOpen]=useState(false)
  const ref=useRef(null)
  useEffect(()=>{function hide(event){if(!ref.current?.contains(event.target)||event.key==='Escape')setOpen(false)}document.addEventListener('pointerdown',hide);document.addEventListener('keydown',hide);return()=>{document.removeEventListener('pointerdown',hide);document.removeEventListener('keydown',hide)}},[])
  return <div className="dropdown" ref={ref}><div onClick={()=>setOpen(!open)}>{button}</div>{open&&<div className="menu" onClick={()=>setOpen(false)}>{children}</div>}</div>
}
