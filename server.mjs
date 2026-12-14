import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {randomUUID,createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {existsSync,mkdirSync,readFileSync} from 'node:fs'
import {makeProject,validateProject} from './src/project.mjs'
import {localDay,calculate} from './src/engine.mjs'
import {readSheet} from './read-sheet.mjs'
import {exportBook, exportTemplate} from './workbook.mjs'
import {reportPDF} from './report.mjs'

const root=fileURLToPath(new URL('.',import.meta.url))
process.chdir(root)
if (process.argv.includes('--dev') || !existsSync('public/main.js')) await import('./build.mjs')
const port=Number(process.env.PORT || 4176)
const folder=process.env.HOTEL_DATA || join(root,'data')
mkdirSync(folder,{recursive:true})
const database=new DatabaseSync(join(folder,'hotel.db'))
database.exec(`PRAGMA journal_mode=WAL;
PRAGMA foreign_keys=ON;
PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS projects(id INTEGER PRIMARY KEY, revision INTEGER NOT NULL, content TEXT NOT NULL, updated TEXT);
CREATE TABLE IF NOT EXISTS versions(id INTEGER PRIMARY KEY, project INTEGER REFERENCES projects, revision INTEGER, title TEXT, content TEXT, created TEXT);
CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY,project INTEGER REFERENCES projects,revision INTEGER, action TEXT, created TEXT, content TEXT);
CREATE TABLE IF NOT EXISTS attachments(id TEXT PRIMARY KEY,project INTEGER REFERENCES projects,name TEXT,sha TEXT,body BLOB,created TEXT);`)
const get=(sql,...params)=>database.prepare(sql).get(...params)
const all=(sql,...params)=>database.prepare(sql).all(...params)
const write=(sql,...params)=>database.prepare(sql).run(...params)
function transaction(action){
  database.exec('BEGIN IMMEDIATE')
  try {const result=action();database.exec('COMMIT');return result}
  catch(error) {database.exec('ROLLBACK');throw error}
}
function fail(message,status=400){throw Object.assign(new Error(message),{status})}
function event(id,revision,action,data=null) {
  write('INSERT INTO events(project,revision,action,created,content) VALUES(?,?,?,?,?)',id,revision,action,new Date().toISOString(),data && JSON.stringify(data))
}
function snapshot(id,revision,content,title,created){
  const frozen={...content,asOf:localDay(),calculation:calculate(content)}
  return write('INSERT INTO versions(project,revision,title,content,created) VALUES(?,?,?,?,?)',id,revision,title,JSON.stringify(frozen),created).lastInsertRowid
}
function create(data) {
  const issue=validateProject(data)
  if(issue) fail(issue)
  return transaction(()=>{
    const now=new Date().toISOString()
    const id=write('INSERT INTO projects(revision,content,updated) VALUES(1,?,?)',JSON.stringify(data),now).lastInsertRowid
    event(id,1,'建立项目',data)
    if(data.sample) snapshot(id,1,data,'原始报价 · 样本 S',now)
    return id
  })
}
if (!get('SELECT id FROM projects LIMIT 1')) create(makeProject({},true))
function project(id,version=0){
  const row=version?get('SELECT project as id,revision,content,created AS updated,title FROM versions WHERE project=? AND id=?',id,version):get('SELECT * FROM projects WHERE id=?',id)
  if(!row) fail('未找到项目或版本',404)
  const {content,...meta}=row
  return {...meta,version,data:JSON.parse(content)}
}
function workspace(id,version){
  return {...project(id,version),projects:all("SELECT id, json_extract(content,'$.name') as name, json_extract(content,'$.topic') as topic, json_extract(content,'$.sample') AS sample FROM projects ORDER BY updated DESC"),versions:all('SELECT id,title,revision,created FROM versions WHERE project=? ORDER BY id DESC',id), events:all('SELECT id,revision,action,created FROM events WHERE project=? ORDER BY id DESC LIMIT 100',id)}
}
function save(id,input){
  const {data,revision,action,lock}=input
  delete data.calculation
  delete data.asOf
  const issue=validateProject(data)
  if (issue) fail(issue)
  if(lock && (!String(lock).trim() || String(lock).length>60)) fail('请核对版本名称')
  if(data.meeting && ['owner','decision','reason','due','threshold','chair'].some(key=>!data.meeting[key]?.trim())) fail('请完整记录会议结论、复议条件和负责人')
  return transaction(()=>{
    const current=project(id)
    if(revision!==current.revision) fail('项目已更新到 R'+current.revision+'，未覆盖对方的内容。请重新加载后再试。',409)
    if(input.copyFrom){
      project(id,input.copyFrom)
      snapshot(id,revision,current.data,'复制试算前 · R'+revision,new Date().toISOString())
    }
    data.sample=current.data.sample
    data.rule=current.data.rule
    const now=new Date().toISOString()
    write('UPDATE projects SET revision=?,content=?,updated=? WHERE id=?',revision+1,JSON.stringify(data),now,id)
    event(id,revision+1,action || '保存工作稿',data)
    if(lock) return snapshot(id,revision+1,data,lock,now)
    return 0
  })
}
async function bytes(request,limit){
  const chunks=[]
  let length=0
  for await(const chunk of request){length+=chunk.length;if(length>limit) fail('上传内容超过大小限制',413);chunks.push(chunk)}
  return Buffer.concat(chunks)
}
const mime={'/':'text/html; charset=utf-8','/main.js':'text/javascript; charset=utf-8','/main.css':'text/css; charset=utf-8','/icon.svg':'image/svg+xml'}
const sheetMime='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
const server=createServer(async(request,response)=>{
  const send=(payload,status=200)=>{response.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});response.end(JSON.stringify(payload))}
  const download=(name,content,type='application/octet-stream')=>{
    response.writeHead(200,{'Content-Type':type,'Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(name)})
    response.end(content)
  }
  try {
    response.setHeader('Cache-Control','no-store')
    response.setHeader('X-Content-Type-Options','nosniff')
    response.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'")
    const host=request.headers.host
    if(!['127.0.0.1:'+port,'localhost:'+port].includes(host) || (request.headers.origin && request.headers.origin!=='http://'+host)) fail('仅限本机访问',403)
    const {pathname,searchParams}=new URL(request.url,'http://'+host)
    if(Object.hasOwn(mime,pathname)) {response.writeHead(200,{'Content-Type':mime[pathname]});return response.end(readFileSync('public'+(pathname==='/'?'/index.html':pathname)))}
    const post=request.method==='POST'
    if(post && request.headers['x-workbench']!=='local') fail('访问来源不符',403)
    const id=Number(searchParams.get('project')||1),version=Number(searchParams.get('version')||0)
    if(!post && pathname==='/api/health')return send({app:'boheng',ready:true})
    if(!post && pathname==='/api/project') return send(workspace(id,version))
    if(post && pathname==='/api/create'){
      const data=JSON.parse(await bytes(request,20000))
      return send(workspace(create(makeProject(data)),0))
    }
    const current=project(id,version)
    if(post && version) fail('会议快照不可修改',403)
    if(post && pathname==='/api/save'){
      const locked=save(id,JSON.parse(await bytes(request,8*1024*1024)))
      return send(workspace(id,locked))
    }
    if(post && ['/api/upload','/api/preview'].includes(pathname)){
      const name=searchParams.get('name')?.split(/[\\/]/).at(-1)
      if(!name || !/\.(pdf|xlsx|png|jpe?g|csv|docx)$/i.test(name)) fail('请选择 PDF、Excel、CSV、Word 或图片')
      const body=await bytes(request,10*1024*1024)
      if(!body.length)fail('文件为空')
      if(pathname==='/api/preview'){
        try{return send(await readSheet(body,name))}catch{fail('请检查表头、文件格式和行数，或下载模板重新填写')}
      }
      const sha=createHash('sha256').update(body).digest('hex')
      const match=get('SELECT id FROM attachments WHERE project=? AND sha=? AND name=?',id,sha,name)
      const file=match?.id || randomUUID()
      if(!match) write('INSERT INTO attachments VALUES(?,?,?,?,?,?)',file,id,name,sha,body,new Date().toISOString())
      return send({file,name,sha})
    }
    if(!post && pathname==='/api/file'){
      const row=get('SELECT body,name FROM attachments WHERE project=? AND id=?',id,searchParams.get('file'))
      if(!row) fail('找不到原件',404)
      event(id,current.revision,'下载资料原件')
      return download(row.name,row.body)
    }
    if(!post && pathname==='/api/template') return download('经营月报模板.xlsx',await exportTemplate(),sheetMime)
    if(!post && ['/api/book','/api/pdf','/api/requests'].includes(pathname)){
      if(Number(searchParams.get('revision'))!==current.revision) fail('项目版本已变化，请刷新后重新导出',409)
      const isPDF=pathname==='/api/pdf',isList=pathname==='/api/requests'
      const name=current.data.name+'-'+(version?'V'+version:'R'+current.revision)+'-'+(isPDF?'决策单.pdf':isList?'资料索取单.xlsx':'现金复算.xlsx')
      const output=isPDF ? await reportPDF(current):await exportBook(current,isList)
      event(id,current.revision,isPDF?'导出决策单':isList?'导出索取单':'导出现金复算表')
      return download(name,output,isPDF?'application/pdf':sheetMime)
    }
    fail('找不到该资源',404)
  } catch(error) {
    if(!error.status)console.error(error.message)
    send({error:error.status?error.message:'操作失败，请检查文件与服务状态'},error.status||500)
  }
})
server.on('error',error=>{console.error(error.code==='EADDRINUSE'?'本地端口已在使用，请查看已启动的工作台。':error.message);process.exitCode=1})
server.listen(port,'127.0.0.1',()=>console.log('泊衡工作台  http://127.0.0.1:'+port))
