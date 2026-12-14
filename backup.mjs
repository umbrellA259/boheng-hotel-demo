import {DatabaseSync,backup} from 'node:sqlite'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {existsSync,mkdirSync} from 'node:fs'
import {dirname,join,resolve} from 'node:path'
const root=fileURLToPath(new URL('.',import.meta.url))
const folder=process.env.HOTEL_DATA||join(root,'data')
const restoring=process.argv[2]==='restore'
const source=restoring?resolve(process.argv[3]||''):join(folder,'hotel.db')
const name='hotel-'+new Date().toISOString().replace(/[-:.]/g,'')+'.db'
const target=restoring?join(folder,'hotel.db'):join(folder,'backups',name)
if(!existsSync(source))throw new Error('未找到数据文件')
if(existsSync(target))throw new Error('目标文件已存在，请使用独立空目录恢复')
function verify(connection){
  if(connection.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')throw new Error('数据库完整性检查失败')
  if(connection.prepare('PRAGMA foreign_key_check').all().length)throw new Error('项目关联检查失败')
  const parts=['projects','versions','events','attachments']
  const counts=parts.map(table=>connection.prepare('SELECT COUNT(*) AS total FROM '+table).get().total)
  for(const row of connection.prepare('SELECT sha,body FROM attachments').iterate()){
    if(row.sha!==createHash('sha256').update(row.body).digest('hex'))throw new Error('原件校验失败')
  }
  return counts
}
mkdirSync(dirname(target),{recursive:true})
const input=new DatabaseSync(source,{readOnly:true})
try{
  if(restoring)verify(input)
  await backup(input,target)
}finally{input.close()}
const output=new DatabaseSync(target,{readOnly:true})
try{
  const [projects,versions,events,files]=verify(output)
  console.log(restoring?'已恢复独立副本':'备份完成',target)
  console.log('项目',projects,'快照',versions,'记录',events,'原件',files)
}finally{output.close()}
