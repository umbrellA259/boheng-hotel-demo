export const keys = ['A', 'B', 'C']
export const names = { A: '维持及必修', B: '纯运营改善', C: '运营加局改' }
export const colors = { A: '#7489a7', B: '#008572', C: '#cf843b' }
export const valid = Number.isFinite
export const numeric = value => value === null || value === undefined || String(value).trim() === '' || !valid(Number(value)) ? null : Number(value)
export const money = (value, digits = 2) => valid(value) ? (Math.abs(value) < 0.00000001 ? 0 : value).toLocaleString('zh-CN', {minimumFractionDigits: digits, maximumFractionDigits: digits}) : '待核'
export const signed = value => (valid(value) && value > 1e-8 ? '+' : '') + money(value)
export const monthText = value => valid(value) ? '第 ' + value + ' 月' : value ?? '待核'
export const sum = values => values.length && values.every(valid) ? values.reduce((total, value) => total + value, 0) : null
const diff = (first, second) => valid(first) && valid(second) ? first - second : null
export const localDay = (date = new Date()) => new Date(+date - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
export function baseline(rows) {
  const total = field => sum(rows.map(row => row.back === field ? null : row[field]))
  const rooms = total('rooms'), sold = total('sold'), revenue = total('revenue')
  const ratio = (numerator, denominator) => valid(numerator) && denominator > 0 ? numerator / denominator : null
  return {rooms, sold, revenue, adr: ratio(revenue, sold), occ: ratio(valid(sold) ? sold * 100 : null, rooms), revpar: ratio(revenue, rooms)}
}
export function rowError(row) {
  const errors = []
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(row.month)) errors.push('月份应为 YYYY-MM')
  for (const [field, name] of [['rooms','可售间夜'],['sold','售出间夜'],['revenue','房费']]) {
    if (row[field] !== null && (!valid(row[field]) || row[field] < 0 || (field !== 'revenue' && !Number.isInteger(row[field])))) errors.push(name + '格式或数值错误')
  }
  if (valid(row.rooms) && row.sold > row.rooms) errors.push('售出超过可售')
  if ([row.rooms,row.sold,row.revenue].every(value => value === null)) errors.push('缺少经营数据')
  return errors.join('、')
}
export function stablePayback(series) {
  if (!series.length || !series.every(valid)) return null
  const finalNegative = series.findLastIndex(value => value < -1e-8)
  if (finalNegative === -1) return '不适用'
  return finalNegative === series.length - 1 ? '未回收' : finalNegative + 1
}
function cumulative(values) {
  let running = 0
  return values.map(value => running = sum([running, value]))
}
export function compare(first, second, rate) {
  const changes = first.map((value, month) => diff(value,second[month]))
  const discounted = changes.map((value, month) => month === 0 ? value : valid(rate) && rate > -100 && valid(value) ? value / (1 + rate / 100) ** month : null)
  const totals = cumulative(changes)
  return {changes, discounted, totals, npv: sum(discounted), net: totals.at(-1), payback: stablePayback(totals)}
}
export function payments(plan, term) {
  if (!valid(plan.cost) || !plan.payment || !term) return null
  if (plan.payment === 'start') return [{month: 0, amount: plan.cost}]
  if (!plan.parts.length || plan.parts.some(part => !Number.isInteger(part.month) || part.month < 0 || part.month > term || !valid(part.amount) || part.amount < 0)) return null
  if (Math.abs(sum(plan.parts.map(part => part.amount)) - plan.cost) > 1e-6) return null
  return plan.parts
}
export function stream(plan, term) {
  const parts = payments(plan, term)
  const paid = [], income = []
  for (let month = 0; month <= term; month++) {
    paid.push(parts ? parts.reduce((total, part) => total + (part.month === month ? part.amount : 0), 0) : null)
    income.push(month === 0 ? 0 : Object.hasOwn(plan.overrides,month) ? plan.overrides[month] : !valid(plan.duration) ? null : month <= plan.duration ? plan.early : plan.steady)
  }
  return {paid, income, flow: income.map((cash, index) => diff(cash, paid[index]))}
}
export function liquidity(opening, events) {
  if (!valid(opening) || !events.length) return {low:null, when:null, end:null, balances:[]}
  let balance = opening
  const balances = events.map(event => balance = sum([balance, event.amount]))
  const low = balances.every(valid) ? Math.min(opening,...balances) : null
  return {low, when: low === null ? null : events[balances.indexOf(low)]?.label ?? '付款前', end: balances.at(-1), balances}
}
export function gateStatus(item, day = localDay()) {
  if (item.state === '通过' && item.expiry && item.expiry < day) return '已过期'
  if (item.state === '通过' && !item.proof?.trim()) return '待核'
  if (item.state === '不适用' && !item.proof?.trim()) return '待核'
  return item.state
}
export function calculate(project) {
  const {term, rate, cash, floor, budget, plans, funding, conditions} = project
  const length = Number.isInteger(term) && term >= 1 && term <= 120 ? term : 0
  const result = {}
  for (const key of keys) {
    const plan = plans[key]
    const series = stream(plan, length)
    const parts=payments(plan,length)
    const totals = cumulative(series.flow)
    const dates = []
    const balances = []
    let running = cash
    for (let month=0;month<=length;month++) {
      const period = month ? '第 ' + month + ' 月' : '期初'
      const monthEnd = month && project.start ? new Date(+project.start.slice(0,4),+project.start.slice(5,7)+month-1,0).getDate() : 31
      const schedule = parts && plan.payment==='parts' ? parts.filter(part=>part.month===month).map(part=>({amount:-part.amount, kind:'payment',name:'付款后',day:part.day??1,order:0})) : []
      if(!schedule.length) schedule.push({amount:diff(0,series.paid[month]),kind:'payment',name:'付款后',day:1,order:0})
      const extra=funding.filter(row=>row.key===key && row.month===month && row.confirmed).map(row=>({...row,kind:'fund',day:row.day??1}))
      const events=[...schedule,...extra,{amount:series.income[month],kind:'income',name:'经营净现金',day:plan.incomeDay??31,order:100}]
      for (const event of events)event.day = Math.min(event.day,monthEnd)
      events.sort((first,second)=>first.day-second.day || first.order-second.order)
      for(const event of events){
        running=sum([running,event.amount])
        const day = !month ? '' : event.kind==='income'&&!plan.incomeDay ? ' 月末' : ' '+event.day+' 日'
        const fixed=event.kind==='payment' && plan.payment==='parts' && parts!==null
        dates.push({kind:event.kind,fixed,label:period+day+' · '+event.name,amount:event.amount,balance:running,month})
      }
      balances.push(running)
    }
    const {low,when} = liquidity(cash,dates)
    const gap = diff(floor,low)
    const gates = conditions.filter(item => item.key === key && !['通过','不适用'].includes(gateStatus(item, project.asOf)))
    const stale = project.docs.filter(item => item.status==='已复核' && item.scope.includes(key) && item.expiry && item.expiry < (project.asOf || localDay()))
    result[key] = {...series, totals, low, when, dates, balances, gates, stale, gap: valid(gap) ? Math.max(gap,0) : null, over: diff(plan.cost,budget)}
  }
  const pairs = {}
  for (const pair of ['BA','CA','CB']) {
    const [first,second] = pair
    const comparable = plans[first].basis && plans[first].basis === plans[second].basis
    pairs[pair] = compare(result[first].flow, comparable ? result[second].flow : [],rate)
  }
  const direct = plans.C.payment === 'start' && Object.keys(plans.C.overrides).every(month => +month > length || valid(plans.C.overrides[month]))
  const economic = direct ? sum([plans.C.cost,pairs.CB.npv]) : null
  const affordable = direct && valid(result.C.low) && valid(floor) && cash >= floor ? sum([plans.C.cost, result.C.low,-floor]) : null
  const ceiling = [economic,affordable,budget].every(valid) ? Math.min(economic,affordable,budget) : null
  const order = [pairs.BA.npv,pairs.CA.npv,pairs.CB.npv].every(valid) ? keys.slice().sort((first,second) => ({A:0,B:pairs.BA.npv,C:pairs.CA.npv})[second] - ({A:0,B:pairs.BA.npv,C:pairs.CA.npv})[first]) : []
  const conflict=firstClosureConflict(project)
  return {...result, ...pairs, economic, affordable, ceiling, order, length, conflict}
}
export function advice(project, result) {
  const {CB, C, order} = result
  const missing = []
  if (!result.length) missing.push('持有期')
  if (!valid(project.rate)) missing.push('折现率')
  if (!order.length) {
    if (!missing.length) missing.push('三案投入、付款计划、现金及税务口径')
    return ['比较依据待补齐', '请核对' + missing.join('、') + '。可单独查看已具备条件的指标。']
  }
  const equal = Math.abs(CB.npv) < 1e-8
  const cheaper = CB.npv < 0 && !equal
  const title = order[0] === 'A' ? '优先保留维持方案，复核新增收益' : equal ? '局改与纯运营方案现值相当' : cheaper ? '优先试行纯运营改善，局改报价需下调' : '局改方案现值领先，建议核验实施条件'
  const why = equal ? '局改相对纯运营无额外现值' : '局改比纯运营' + (cheaper ? '少' : '多') + '创造 ' + money(Math.abs(CB.npv)) + ' 万元现值'
  const limits = [C.gap > 1e-8 ? '现金缺口 ' + money(C.gap) + ' 万元' : C.gap === null ? '现金底线待核' : '未跌破现金底线', C.over > 0 ? '超预算 ' + money(C.over) + ' 万元' : C.over === null ? '预算待核' : '', C.gates.length ? C.gates.length===1 ? C.gates[0].name + '尚未确认' : C.gates.length + ' 项实施条件待处理' : '', C.stale.length ? '引用资料已过期' : '', result.conflict ? result.conflict.date+' 封房冲突' : '']
  return [title,why + '，' + limits.filter(Boolean).join('，') + '。']
}
export const amountText = value => valid(value) ? money(value)+' 万' : '待核'

export function netCash(inputs){
  const {income,costs,tax,working,renewal,mode,fees,settled}=inputs
  const expense=sum([costs,tax,mode==='received'?0:working,renewal,settled?0:fees])
  return diff(income,expense)
}
function firstClosureConflict(project){
  if(!project.closures.length)return null
  const dates=new Set(project.closures.map(row=>row.start))
  if(project.blockStart&&project.blockEnd)dates.add(project.blockStart)
  for(const date of [...dates].sort()){
    const occupied=new Set(project.closures.filter(row=>row.start<=date&&row.end>=date).flatMap(row=>row.rooms)).size
    if(!occupied)continue
    if((project.blockStart&&project.blockEnd&&date>=project.blockStart&&date<=project.blockEnd)||(valid(project.maxClosed)&&occupied>project.maxClosed)||(valid(project.rooms)&&occupied>project.rooms))return {date,occupied}
  }
  return null
}
export function closureStats(project, period) {

  const totalDays = new Date(Number(period.slice(0,4)), Number(period.slice(5)), 0).getDate()
  const calendar = Array.from({length:totalDays},(_,index)=>({day: period+'-'+String(index+1).padStart(2,'0'), rooms:new Set()}))
  for (const entry of project.closures) {
    for (const day of calendar) {
      if (day.day >= entry.start && day.day <= entry.end) entry.rooms.forEach(room => day.rooms.add(room))
    }
  }
  const closed = sum(calendar.map(day=>day.rooms.size))
  const conflicts = calendar.filter(({day, rooms}) => rooms.size && ((project.blockStart && project.blockEnd && day >= project.blockStart && day <= project.blockEnd) || (valid(project.maxClosed) && rooms.size > project.maxClosed) || (valid(project.rooms) && rooms.size > project.rooms)))
  const available = valid(project.rooms) && calendar.every(day=>day.rooms.size <= project.rooms) ? totalDays*project.rooms - closed : null
  return {calendar,closed,available,conflicts}
}
