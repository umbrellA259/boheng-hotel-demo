import ExcelJS from 'exceljs'
import {Readable} from 'node:stream'
import {headers} from './workbook.mjs'
export async function readSheet(body,name){
  const workbook=new ExcelJS.Workbook()
  if(name.toLowerCase().endsWith('.csv'))await workbook.csv.read(Readable.from([body]),{map:value=>value})
  else await workbook.xlsx.load(body)
  const sheet=workbook.worksheets[0]
  if(!sheet||sheet.rowCount>501||sheet.rowCount<2) throw new Error('rows')
  const fields=headers.map((header,index)=>{
    const column=sheet.getRow(1).values.findIndex(value=>String(value).replace(/^\uFEFF/,'').trim()===header)
    if(column<1)throw new Error('header')
    return column
  })
  const rows=[]
  sheet.eachRow((row,line)=>{
    if(line===1)return
    const [period,...values]=fields.map(column=>row.getCell(column).value)
    const month=period instanceof Date?period.toISOString().slice(0,7):String(period??'').trim()
    const errors=[]
    const [rooms,sold,raw]=values.map((value,index)=>{
      if(value===null||String(value).trim()==='')return null
      if((typeof value!=='number'&&typeof value!=='string')||!Number.isFinite(Number(value))){errors.push(headers[index+1]+' 不是数值');return null}
      return Number(value)
    })
    if(!month&&values.every(value=>value===null))return
    rows.push({line,month,rooms,sold,raw,locator:name+' · '+sheet.name+' 第 '+line+' 行 / 列 '+fields.join('、'),error:errors.join('，')})
  })
  if(!rows.length)throw new Error('empty')
  return rows
}
