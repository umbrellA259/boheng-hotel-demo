import requests from './requests.json' with {type:'json'}
import {keys,localDay, valid, rowError} from './engine.mjs'
export const categories = ['权属','结构','消防','许可','品牌','机电','资金','施工窗口']
const gates = [
  ['权属','业主改造授权','立项','业主代表'],['结构','客房隔墙复核','进场','工程负责人'],['消防','工程消防验收','工程交付','工程负责人'],['许可','复业手续','开业','店总'],['品牌','品牌挂牌授权','挂牌','品牌负责人'],['机电','用电及空调容量','进场','工程负责人'],['资金','付款安排确认','签约','财务负责人'],['施工窗口','禁封日及会议排期','进场','前厅经理']
]
export const newPlan = (sample,key) => ({cost: sample ? {A:20,B:24,C:104}[key] : null, basis:'税后项目', duration: sample && key==='C' ? 2 : 0, early:sample && key==='C' ? 8 : null, steady:sample ? {A:10,B:12,C:16}[key] : null, payment: sample ? 'start' : '', incomeDay:null, parts:[], overrides:{}, source:sample ? {A:'必修清单 S-01，合成假设',B:'必修 20 及运营试行 4，合成假设',C:'同范围报价 Q01，含必修与运营投入，合成假设'}[key] : '', note:sample ? {A:'保留已执行措施，完成客房必修', B:'增加渠道调价与安静房排房试点', C:'沿用运营方案，增加客房隔音及卫浴局改'}[key] : ''})
export function makeProject(input, sample=false) {
  const start = sample ? '2027-01-01' : ''
  return {
    name:sample ? '云栖湖畔酒店' : input.name, topic:sample ? '客房局部翻新评审' : input.topic, owner:sample ? '林遥' : input.owner, sample,
    start,term:sample?24:null,rate:sample?1:null,cash:sample?120:null,floor:sample?20:null,budget:sample?110:null,rooms:sample?100:null,
    maxClosed:sample?15:null,blockStart:'',blockEnd:'',restricted:null,rateSource:sample?'样本 S 指定月有效折现率':'',subject:sample?'酒店业主（项目口径）':'',
    plans:Object.fromEntries(keys.map(key=>[key,newPlan(sample,key)])),funding:[],
    docs:requests.map(([id,owner,title,fields,scale,source,impact],index)=>{
      const pending = [3,9,11].includes(index)
      const status = !sample ? '待补' : index===10 ? '不适用' : pending ? '待补' : '已复核'
      return {id,owner,title,fields,scale,source,impact,scope: [4,6,9,10].includes(index) ? 'C' : index===3?'BC':'ABC', status, deadline:sample && pending?'2026-12-28':'', locator:status==='已复核'?'合成样本 S / '+title:'', expiry:'', note:status==='不适用'?'本次不换牌':'',supplier:status==='已复核'?owner:'',reviewer:status==='已复核'?'评审组':'',history:[]}
    }),
    conditions:gates.map(([category,name,stage,owner],index)=>({id:'G'+(index+1),category,name,stage,owner,key:'C',state:!sample || index===3?'待核':index===4?'不适用':'通过',proof:!sample||index===3?'':index===4?'沿用原品牌，不涉及换牌':'样本 S / 模拟凭证 0'+(index+1),expiry:'',reviewer:sample && index!==3?'评审组':'',note:sample && index===3?'请补充营业前检查书面意见':'',due:sample&&index===3?'2026-12-28':''})),
    months:sample?[{id:'M1',month:'2026-04',rooms:3000,sold:2100,revenue:630000,unit:'元',raw:630000,locator:'示例月报.xlsx · 客房表第 8 行',supplier:'店总',reviewer:'财务',state:'已采用',reason:'合成样本'}]:[],
    reviews:{}, actions:sample?[{issue:'临街客房噪声',sold:1000,count:12,ops:'按需求排房，优先试售安静房',work:'更换门缝密封条并复测隔音',target:'每百间夜投诉低于 0.8 起',due:'2027-02-28',cost:4,owner:'店总'}]:[],
    closures:sample?[{rooms:Array.from({length:10},(_,index)=>String(301+index)),start:'2027-01-01',end:'2027-01-05'},{rooms:Array.from({length:10},(_,index)=>String(301+index)),start:'2027-01-04',end:'2027-01-07'}]:[],
    quoteRows:[], stated:null, quoteReason:'', meeting:null, rule:'现金法 1.0'
  }
}
export function validateProject(data) {
  if (![data.name,data.topic,data.owner].every(value=>typeof value==='string' && value.trim())) return '请填写门店、议题和负责人'
  if (data.term!==null && (!Number.isInteger(data.term) || data.term < 1 || data.term>120)) return '持有期应为 1 至 120 个整月'
  if (valid(data.rate) && data.rate <= -100) return '月折现率须大于 -100%'
  if ([data.rooms,data.maxClosed].some(value=>valid(value) && (!Number.isInteger(value) || value<0))) return '房量须为非负整数'
  if (data.blockStart && data.blockEnd && data.blockEnd < data.blockStart) return '禁封日期顺序错误'
  if (data.months.some(row=>rowError(row))) return '经营月报存在错误行'
  const adopted = data.months.filter(row=>row.state==='已采用').map(row=>row.month)
  if (adopted.length!==new Set(adopted).size) return '每月仅允许选用一个版本'
  if (data.months.some(row=>row.state==='已采用' && (!row.reviewer?.trim() || row.supplier.trim()===row.reviewer.trim()))) return '请由另一位复核人确认月报'
  for(const key of keys){
    const plan=data.plans[key]
    if ([plan.incomeDay,...plan.parts.map(part=>part.day)].some(value=>value!=null&&(!Number.isInteger(value)||value<1||value>31))) return '月内日须在 1 至 31 日之间'
    if (plan.cost!==null && (!valid(plan.cost)||plan.cost<0)) return '总投入须为非负数'
    if (plan.duration!==null && (!Number.isInteger(plan.duration)||plan.duration<0||plan.duration>120)) return '过渡期应为 0 至 120 个整月'
  }
  for(const item of data.conditions) {
    if (['通过','不适用'].includes(item.state) && (!item.proof?.trim()||!item.reviewer?.trim())) return '请填写凭证或不适用理由及复核人'
  }
  return ''
}
export const docState = (item,day=localDay()) => item.expiry && item.expiry < day && item.status==='已复核' ? '已过期' : item.status
export const pendingDocs = data => data.docs.filter(item=>!['已复核','不适用'].includes(docState(item,data.asOf)))
export function quoteTotal(rows){
  return rows.length ? rows.reduce((total,row)=>total+(row.replaced?0:row.amount*row.share/100),0) : null
}
