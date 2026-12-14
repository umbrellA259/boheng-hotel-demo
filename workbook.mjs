import ExcelJS from 'exceljs'
import {valid,calculate,keys,names,gateStatus} from './src/engine.mjs'
import {pendingDocs,docState} from './src/project.mjs'
export const headers=['月份','可售间夜','售出间夜','客房收入']

const currency='#,##0.00;[Red](#,##0.00);0.00'
function createSheet(book,name,widths){
  const sheet=book.addWorksheet(name,{views:[{showGridLines:false,state:'frozen',ySplit:4}],pageSetup:{orientation:'landscape',fitToPage:true,fitToWidth:1,fitToHeight:0}})
  widths.forEach((width,index)=>{sheet.getColumn(index+1).width=width})
  return sheet
}
function put(sheet,line,values,type='',height=24){
  const row=sheet.getRow(line);row.height=height
  values.forEach((value,index)=>{
    const cell=row.getCell(index+1);cell.value=value
    const header=type==='header',title=type==='title',input=type==='input'&&index>0
    cell.font={name:'Microsoft YaHei',size:title?14:10,bold:header||title,color:{argb:header?'FFFFFFFF':input?'FF1755AC':value?.formula?.includes('!')?'FF087554':'FF1E3E3A'}}
    cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:header?'FF194B46':input?'FFF1F6FD':line%2?'FFF1F6F4':'FFFFFFFF'}}
    cell.alignment={vertical:'middle',wrapText:true,indent:1,horizontal:valid(value)||value?.formula?'right':'left'}
    if(valid(value)||value?.formula)cell.numFmt=currency
  })
}
function title(sheet,label,description,columns){
  for(const [line,text] of [[2,label],[3,description]]){
    sheet.mergeCells(line,1,line,columns);put(sheet,line,[text],line===2?'title':'',line===2?32:28)
  }
}
export async function exportTemplate(){
  const book=new ExcelJS.Workbook()
  const sheet=createSheet(book,'经营月报',[19,19,19,23])
  sheet.views=[{state:'frozen',ySplit:1}]
  put(sheet,1,headers,'header')
  sheet.getColumn(1).numFmt='@'
  const info=createSheet(book,'填写说明',[105])
  put(info,2,['整店月报填写说明'],'title',32)
  put(info,3,['按自然月填写，月份使用 YYYY-MM 文本。间夜数为非负整数，客房收入统一用元或万元，导入时选择单位。'],'',48)
  put(info,4,['未取得的数据保留空白，实际为零填 0。请勿上传住客明细。最多 500 行，首张表请使用数值而非公式。'],'',45)
  return book.xlsx.writeBuffer()
}
function formula(expression,result){return {formula:expression,result:result??'待核'}}
function safe(expression,refs,result){return formula('IF(COUNT('+refs.join(',')+')='+refs.length+','+expression+',"待核")',result)}
export async function exportBook(record,requestsOnly=false){
  const {data,version,revision,updated}=record
  const result=data.calculation||calculate(data)
  const book=new ExcelJS.Workbook()
  book.creator='泊衡 · 酒店改造决策';book.calcProperties.fullCalcOnLoad=true
  const identity=data.name+' ｜ '+(version?'V'+version:'R'+revision)+' ｜ '+new Date(updated).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false})+(data.sample?' ｜ 合成样本':' ｜ 有条件试算')
  const requests=createSheet(book,requestsOnly?'资料索取单':'未结资料',[24,16,15,15,14,50,40,36])
  title(requests,'资料索取单 · '+identity,data.topic+'　按当前资料状态生成，请仅提供脱敏材料。',8)
  put(requests,4,['事项','责任人','期限','状态','适用方案','所需字段','原件建议','缺件影响'],'header')
  pendingDocs(data).forEach((row,index)=>put(requests,index+5,[row.title,row.owner,row.deadline,docState(row,data.asOf),row.scope,row.fields,row.source,row.impact],'',73))
  if(requestsOnly)return book.xlsx.writeBuffer()
  const summary=createSheet(book,'决策复算',[25,19,19,19,20,18,22])
  title(summary,'决策复算 · '+identity,'金额单位为万元，净现金按月末折现。蓝色为快照输入，绿色链接其他工作表。',7)
  put(summary,4,['对照关系','期初差额','增量净现值','累计增量','稳定回收月','最低余额','现金缺口'],'header')
  const inputs=createSheet(book,'参数',[29,20,20,20,28,26])
  title(inputs,'参数 · '+identity,'蓝字为录入值。分期付款由收付顺序表汇总至项目现金表。持有期以导出月份为准。',6)
  put(inputs,4,['项目','当前值','单位','','',''],'header')
  for(const [index,row] of [['月有效折现率',valid(data.rate)?data.rate/100:null,'%'],['期初可动用',data.cash,'万元'],['现金底线',data.floor,'万元'],['预算',data.budget,'万元'],['持有期',data.term,'月'],['现金归属',data.subject],['起算日',data.start]].entries())put(inputs,5+index,row,'input')
  inputs.getCell('B5').numFmt='0.000%'
  put(inputs,13,['方案','方案总投入','过渡期（月）','过渡期月现金','稳定期月现金','口径'],'header')
  keys.forEach((key,index)=>{const plan=data.plans[key];put(inputs,index+14,[key+' '+names[key],plan.cost,plan.duration,plan.early,plan.steady,plan.basis],'input');inputs.mergeCells(19+index,2,19+index,6);put(inputs,19+index,[key+' 来源',plan.source],'',45)})
  const term=result.length
  const end=5+term
  const cash=createSheet(book,'项目现金',[12,...Array(12).fill(17)])
  title(cash,'分案现金 · '+identity,'每组依次为付款、经营净现金、投资后净现金及可用余额。分期与单月覆盖按导出时点列入。',13)
  put(cash,4,['月序',...keys.flatMap(key=>['付款','经营现金','项目净现金','可用余额'].map(label=>key+' '+label))],'header')
  for(let month=0;month<=term;month++){
    const line=month+5
    const values=[month]
    keys.forEach((key,index)=>{
      const plan=data.plans[key],calc=result[key],source=14+index
      const [pay,net,flow,balance]=['BCDE','FGHI','JKLM'][index]
      const param=column=>"'参数'!"+column+'$'+source
      const payment=plan.payment==='start'&&term?(month===0?safe(param('B'),[param('B')],calc.paid[month]):0):calc.paid[month]
      const income=month===0?0:Object.hasOwn(plan.overrides,month)?calc.income[month]:formula('IF(ISNUMBER('+param('C')+'),IF(A'+line+'<='+param('C')+',IF(ISNUMBER('+param('D')+'),'+param('D')+',"待核"),IF(ISNUMBER('+param('E')+'),'+param('E')+',"待核")),"待核")',calc.income[month])
      const previous=month?balance+(line-1):"'参数'!$B$6"
      const extras=data.funding.filter(row=>row.confirmed&&row.key===key&&row.month===month).reduce((total,row)=>total+row.amount,0)
      values.push(payment,income,safe(net+line+'-'+pay+line,[pay+line,net+line],calc.flow[month]),safe(previous+'+'+flow+line+'+('+extras+')',[previous,flow+line],calc.balances[month]))
    })
    put(cash,line,values);cash.getCell('A'+line).numFmt='0'
  }
  const liquidity=createSheet(book,'收付顺序',[17,29,20,20,19])
  title(liquidity,'逐笔核对 · '+identity,'未确认的融资不计入可用余额。经营净现金默认月末到账，月内按已登记日期和顺序模拟。',5)
  put(liquidity,4,['方案','事项','收付','余额','月序'],'header')
  let nextLine=5
  const limits={}
  const paymentRefs={}
  keys.forEach((key,index)=>{
    const first=nextLine
    result[key].dates.forEach(event=>{
      if(event.fixed){
        const slot=key+event.month
        paymentRefs[slot]??=[]
        paymentRefs[slot].push("'收付顺序'!C"+nextLine)
      }
      const previous=nextLine===first?"'参数'!B6":'D'+(nextLine-1)
      const column=event.kind==='payment'||(!event.kind&&event.label.endsWith('· 付款后'))?['B','F','J'][index]:event.kind==='income'||(!event.kind&&event.label.endsWith('· 结余'))?['C','G','K'][index]:null
      const ref="'项目现金'!"+column+(event.month+5)
      const amount=column&&!event.fixed?safe((['B','F','J'].includes(column)?'-':'')+ref,[ref],event.amount):event.amount
      put(liquidity,nextLine,[key,event.label,amount,safe(previous+'+C'+nextLine,[previous,'C'+nextLine],event.balance),event.month]);nextLine++
    })
    const range="'收付顺序'!D"+first+':D'+(nextLine-1)
    limits[key]=formula('IF(AND(COUNT('+range+')='+(nextLine-first)+",ISNUMBER('参数'!B6)),MIN("+range+",'参数'!B6),\"待核\")",result[key].low)
  })
  keys.forEach((key,index)=>{
    for(let month=0;month<=term;month++){
      const refs=paymentRefs[key+month]
      if(refs)cash.getCell(['B','F','J'][index]+(month+5)).value=safe('-SUM('+refs.join(',')+')',refs,result[key].paid[month])
    }
  })
  const columns={A:'D',B:'H',C:'L'}
  for(const [offset,pair] of ['BA','CA','CB'].entries()){
    const [first,second]=pair
    const match=data.plans[first].basis&&data.plans[first].basis===data.plans[second].basis
    const calc=result[pair]
    const tab=createSheet(book,pair,[13,21,21,21,21,21,20])
    title(tab,first+' 相对 '+second+' · '+identity,'差额为候选减对照。出现负值时记录该月，稳定回收月为最后一次负值后的第一月。',7)
    put(tab,4,['月序',first+' 净现金',second+' 净现金','当期增量','累计增量','折现增量','负值月份'],'header')
    for(let month=0;month<=term;month++){
      const line=month+5, delta='D'+line, cumulative='E'+line,rate="'参数'!$B$5"
      const cashRef=key=>{const ref="'项目现金'!"+columns[key]+line;return safe(ref,[ref],result[key].flow[month])}
      const before='E'+(line-1)
      put(tab,line,[month,cashRef(first),cashRef(second),match?safe('B'+line+'-C'+line,['B'+line,'C'+line],calc.changes[month]):'口径待核',safe(month?before+'+'+delta:delta,month?[before,delta]:[delta],calc.totals[month]),safe(month?delta+'/(1+'+rate+')^A'+line:delta,month?[delta,rate]:[delta],calc.discounted[month]),formula('IF(ISNUMBER('+cumulative+'),IF('+cumulative+'<-0.00000001,A'+line+',-1),"待核")',valid(calc.totals[month])?(calc.totals[month]<-1e-8?month:-1):null)])
      tab.getCell('A'+line).numFmt='0';tab.getCell('G'+line).numFmt='0;"—";0'
    }
    const row=offset+5,discounted=pair+'!F5:F'+end,negatives=pair+'!G5:G'+end,maximum='MAX('+negatives+')'
    put(summary,row,[first+' − '+second,formula(pair+'!D5',calc.changes[0]),formula('IF(COUNT('+discounted+')='+(term+1)+',SUM('+discounted+'),"待核")',calc.npv),formula(pair+'!E'+end,calc.net),formula('IF(COUNT('+negatives+')<'+(term+1)+',"待核",IF('+maximum+'=-1,"不适用",IF('+maximum+'='+term+',"未回收",'+maximum+'+1)))',calc.payback),limits[first],safe("MAX(0,'参数'!B7-F"+row+')',["'参数'!B7",'F'+row],result[first].gap)])
    summary.getCell('E'+row).numFmt='0'
  }
  for(const [offset,text] of [data.topic,'决定　'+(data.meeting?.decision||'待议'),'负责人　'+(data.meeting?.owner||data.owner)+'　期限　'+(data.meeting?.due||'待定'),'复议条件　'+(data.meeting?.threshold||'待补'),'仅供本次评审。导出时点的阶段和分期结构已固定，修改结构请返回工作台重新导出。'].entries()){
    summary.mergeCells(10+offset,1,10+offset,7);put(summary,10+offset,[text],'',44)
  }
  const gates=createSheet(book,'实施条件',[13,17,20,28,15,40,18])
  title(gates,'实施条件 · '+identity,'通过凭证和不适用理由仅用于相应节点。',7)
  put(gates,4,['方案','类别','节点','事项','状态','凭证或理由','复核人'],'header')
  data.conditions.forEach((item,index)=>put(gates,5+index,[item.key,item.category,item.stage,item.name,gateStatus(item,data.asOf),item.proof,item.reviewer],'',42))
  book.views=[{activeTab:1,firstSheet:0,visibility:'visible'}]
  return book.xlsx.writeBuffer()
}
