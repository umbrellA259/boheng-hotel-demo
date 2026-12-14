import {spawn} from 'node:child_process'
const port=Number(process.env.PORT || 4176)
const address='http://127.0.0.1:'+port
async function running(){
  try{
    const response=await fetch(address+'/api/health',{signal:AbortSignal.timeout(750)})
    const status=await response.json()
    return status.app==='boheng'&&status.ready
  }catch{return false}
}
if(!await running())await import('./server.mjs')
if(await running()){
  console.log('工作台已就绪。请在使用期间保留服务窗口。')
  if(!process.argv.includes('--quiet')){
    const browser=spawn('rundll32.exe',['url.dll,FileProtocolHandler',address],{windowsHide:true,stdio:'ignore',detached:true})
    browser.on('error',()=>console.log('请在浏览器中打开 '+address))
    browser.unref()
  }
}else{
  console.error('启动失败，请查看服务窗口提示。')
  process.exitCode=1
}
