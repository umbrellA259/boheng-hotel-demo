import {calculate,advice,names,keys,valid,money,signed,monthText,gateStatus} from './src/engine.mjs'
import {pendingDocs} from './src/project.mjs'
const escape=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export function reportHTML(record){
  const {data,updated,revision,version}=record
  const result=data.calculation||calculate(data)
  const [title,detail]=advice(data,result)
  const versionName=version?'V'+version+' · '+record.title:'工作稿 R'+revision
  const stamp=new Date(updated).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false})
  const rows=keys.map(key=>{
    const plan=data.plans[key],row=result[key],pair=result[key+'A']
    const values=[key+'　'+names[key],money(plan.cost),pair?signed(pair.npv):'基线',key==='B'?'对照':key==='C'?signed(result.CB.npv):valid(result.BA.npv)?signed(-result.BA.npv):'待核',pair?monthText(pair.payback):'—',money(row.low)]
    return '<tr>'+values.map(value=>'<td>'+escape(value)+'</td>').join('')+'</tr>'
  }).join('')
  const meeting=data.meeting
  const pending=pendingDocs(data)
  const factors=[['相对纯运营净现值',signed(result.CB.npv)],['局改最低余额',money(result.C.low)],['等值投入',money(result.economic)]]
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><style>
  @page{size:A4;margin:0}*{box-sizing:border-box}body{color:#203e39;margin:0;font:14px/1.65 'Microsoft YaHei',sans-serif}article{padding:44px 50px 24px;width:793px;overflow-wrap:anywhere}header,footer,section,aside{display:flex;align-items:center;justify-content:space-between;gap:10px}header,footer{color:#4a6862;font-size:12px;border-bottom:1px solid #91afa8;padding-bottom:10px}footer{border-top:1px solid #91afa8;border-bottom:none;padding-top:11px;margin-top:20px}h1{font-size:26px;margin:15px 0 0}h2{font-size:18px;line-height:1.5;margin:0 0 5px}h3{font-size:16px;margin:18px 0 6px}p{margin:4px 0}main{margin-top:17px;color:#fff;background:#103e39;padding:18px 22px;border-radius:9px}main p{color:#dceae4;font-size:13px}section{margin-top:17px}section div{flex:1;font-size:12px}section b{display:block;font-size:23px;line-height:1.4;color:#f2d49c}table{border-collapse:collapse;width:100%;font-size:13px;text-align:right}th,td{padding:9px;border-bottom:1px solid #d9e3df}th,aside{background:#eef4f2}th:first-child,td:first-child{text-align:left}small{font-size:12px;color:#637773}aside{padding:13px 17px;font-size:13px;display:block;border-radius:6px}label{color:#116457;font-weight:bold}em{font-style:normal;color:#ad6223}hr{border:0;border-top:1px solid #dfe8e4;margin:10px 0}body.dense article{font-size:13px;padding:30px 44px}body.dense h3{margin:10px 0 3px}body.dense main{padding:12px 16px}body.dense td{padding:6px 9px}</style>
  <article><header><b>泊衡　 /　 改造投资决策单</b><span>${escape(versionName)}　${stamp}</span></header>
  <h1>${escape(data.name)}</h1><p>${escape(data.topic)}　<em>${data.sample?'模拟数据 · ':''}有条件试算</em></p>
  <small>${escape(data.subject||'归属待核')}　 ·　${escape(data.start||'起算日待核')}　 ·　持有 ${valid(data.term)?data.term+' 个月':'待核'}　 ·　月折现率 ${valid(data.rate)?money(data.rate,3)+'%':'待核'}　 ·　单位万元</small>
  <main><h2>${escape(title)}</h2><p>${escape(detail)}</p><section>${factors.map(([label,value])=>'<div>'+label+'<b>'+value+'</b></div>').join('')}</section></main>
  <h3>三案对照</h3><table><thead><tr><th>方案</th><th>总投入</th><th>较 A 净现值</th><th>较 B 净现值</th><th>较 A 回收</th><th>最低余额</th></tr></thead><tbody>${rows}</tbody></table>
  <p>局改较纯运营静态回收　${monthText(result.CB.payback)}　 ·　期末累计差额　${signed(result.CB.net)} 万元</p>
  <h3>局改边界与实施条件</h3>
  <aside>预算上限　${money(data.budget)}　　现金约束上限　${money(result.affordable)}　　现金底线　${money(data.floor)}<hr/>
  <label>待核事项　</label>${result.C.gates.length?escape(result.C.gates.slice(0,3).map(item=>item.name+'（'+gateStatus(item,data.asOf)+' · '+item.owner+'）').join('、'))+'，共 '+result.C.gates.length+' 项':'暂无未结条件，仍须专业确认'}<br>
  ${result.conflict?'<label>封房冲突　</label>'+escape(result.conflict.date)+'　'+result.conflict.occupied+' 间<br>':''}<label>资料跟进　</label>${pending.length?escape(pending.slice(0,3).map(row=>row.title).join('、'))+'，共 '+pending.length+' 项':'暂无待补资料'}</aside>
  <h3>会议决定　 /　 ${escape(meeting?.decision||'待议')}</h3>
  <p>${escape(meeting?.reason||'尚未记录决定。请核对报价、付款计划与复业凭证。')}</p><p><label>复议条件　</label>${escape(meeting?.threshold||'待讨论')}</p>
  <p>决定人　${escape(meeting?.chair||'待定')}　 ·　负责人　${escape(meeting?.owner||data.owner)}　 ·　期限　${escape(meeting?.due||'待定')}</p>
  <footer><span>${escape(data.rule)}　 /　 计算详见同版复算表，试算不构成开工或营业许可。</span><b>01　/　01</b></footer></article></html>`
}
