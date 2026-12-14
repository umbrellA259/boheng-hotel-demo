import {chromium} from 'playwright-core'
import {existsSync} from 'node:fs'
import {reportHTML} from './report-html.mjs'
export {reportHTML}
export async function reportPDF(record){
  const executablePath=[process.env.BROWSER_PATH,'C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Microsoft/Edge/Application/msedge.exe','/usr/bin/chromium','/usr/bin/google-chrome'].find(file=>file&&existsSync(file))
  const browser=await chromium.launch({executablePath,headless:true})
  try{
    const page=await browser.newPage()
    await page.setContent(reportHTML(record))
    const scale=await page.evaluate(()=>{
      const article=document.querySelector('article')
      if(article.offsetHeight>1110)document.body.className='dense'
      return Math.min(1,1108/article.offsetHeight)
    })
    return await page.pdf({format:'A4',printBackground:true,scale})
  }finally{await browser.close()}
}
