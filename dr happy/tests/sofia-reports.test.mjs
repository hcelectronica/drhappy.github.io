import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'
import { createRequire } from 'node:module'
import ts from 'typescript'

const source = (await readFile(new URL('../supabase/functions/_shared/sofiaReports.ts', import.meta.url), 'utf8'))
  .replace(/^import .*$/gm, '').replace(/^export /gm, '')
const endpoint = (await readFile(new URL('../supabase/functions/workspace-data/index.ts', import.meta.url), 'utf8')).replace(/^import .*$/gm, '')
const patient = (id, consultations = []) => ({ id, ownerUserId: 'doctor-a', nombre: '=Test', apellido: '+Apellido',
  dni: '00123', birthDate: '2000-01-01', telefono: '-123', email: '@test', obraSocial: 'A', numeroAfiliado: '004', consultations,
  patologiasConocidas: 'PRIVATE CLINICAL DATA' })
function fixture() {
  const state = { session: 'doctor-a', workspace: [patient('a')], archives: [], fail: '' }
  const calls = []
  let handler
  const admin = { from(table) {
    let filters = [], start = 0, end = Infinity
    const q = { select(value) { calls.push({table, columns:value, filters}); return q },
      eq(k,v) { filters.push([k,v]); return q }, neq() { return q }, maybeSingle() { return q },
      order() { return q }, range(a,b) { start=a; end=b; return q },
      then(resolve,reject) {
        const owner = filters.find(([k])=>k==='user_id'||k==='professional_id')?.[1]
        const data = table === 'user_workspaces' ? owner === 'doctor-a' ? {patients_json:state.workspace} : {patients_json:[patient('other')]} :
          table === 'dental_patient_archives' ? (owner === 'doctor-a' ? state.archives : []).slice(start,end+1) : null
        return Promise.resolve({data,error:state.fail===table?{message:'unavailable'}:null}).then(resolve,reject)
      } }
    return q
  } }
  const context = vm.createContext({ Deno:{env:{get:()=> 'synthetic'},serve:fn=>{handler=fn}},
    createClient:()=>admin, resolveProfessionalId:async()=>state.session, corsHeaders:{}, Response, console:{error(){}} })
  vm.runInContext(ts.transpile(`${source}\n${endpoint}`,{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}),context)
  return {state,calls, async request(report, extra={}) {
    const res = await handler(new Request('https://fixture.invalid',{method:'POST',body:JSON.stringify({action:'sofia-report',report,...extra})}))
    return {status:res.status,body:await res.json()}
  }}
}
test('reports authenticate, isolate by session and project only eight fields',async()=>{
  const h=fixture()
  let r=await h.request({type:'padron'}, {professionalId:'doctor-b'})
  assert.equal(r.status,200); assert.deepEqual(r.body.report.rows,[{
    nombre:'=Test',apellido:'+Apellido',dni:'00123',nacimiento:'2000-01-01',telefono:'-123',email:'@test',cobertura:'A',afiliado:'004',
  }])
  assert.ok(h.calls.every(q=>q.filters.some(([,v])=>v==='doctor-a')))
  assert.ok(!JSON.stringify(r.body).includes('PRIVATE CLINICAL DATA'))
  h.state.session=null; r=await h.request({type:'padron'}); assert.equal(r.status,401)
})
test('archives are paginated, excluded by default, merged once when requested',async()=>{
  const h=fixture(); h.state.workspace=[patient('a'),patient('hidden')]
  h.state.archives=Array.from({length:1001},(_,i)=>({patient_id:i===1000?'hidden':`old-${i}`,patient:patient(i===1000?'hidden':`old-${i}`)}))
  let r=await h.request({type:'padron'})
  assert.equal(r.body.report.rows.length,1)
  assert.equal(h.calls.filter(q=>q.table==='dental_patient_archives').length,3)
  r=await h.request({type:'padron',includeArchived:true})
  assert.equal(r.body.report.rows.length,1002)
})
test('statistics count distinct patients across months and exclude initial loads and flag invalid dates',async()=>{
  const h=fixture(); h.state.workspace=[
    patient('a',[{id:'initial-1',date:'2026-01-02'}, {id:'x',date:'2026-02-01T01:00:00Z'}, {id:'y',date:'2026-02-02'}, {id:'z',date:'bad'}]),
    patient('b',[{id:'one',date:'2026-02-15'}, {id:'two',date:'2026-03-01'}]),
  ]
  const r=await h.request({type:'atenciones',from:'2026-01-31',to:'2026-02-28'})
  assert.equal(r.status,200)
  assert.deepEqual(r.body.report,{type:'atenciones',patients:2,attentions:3,invalidDates:1,
    rows:[{month:'2026-01',patients:1,attentions:1},{month:'2026-02',patients:2,attentions:2}]})
})
test('invalid inputs, inconsistent owners and database failures cannot return success',async()=>{
  const h=fixture()
  for (const spec of [{type:'all'},{type:'padron',from:'2026-01-01'},{type:'atenciones',from:'2026-02-30'},
    {type:'atenciones',from:'2026-03-01',to:'2026-01-01'},{type:'padron',coverage:'A'}]) {
    assert.equal((await h.request(spec)).status,400)
  }
  for (const table of ['user_workspaces','dental_patient_archives']) {
    h.state.fail=table; assert.equal((await h.request({type:'padron'})).status,500)
  }
  h.state.fail=''; h.state.workspace=[{...patient('a'),ownerUserId:'doctor-b'}]
  assert.equal((await h.request({type:'padron'})).status,500)
})
test('Excel stores formula-looking patient data as strings and blocks a changed session',async()=>{
  const file=await readFile(new URL('../src/sofiaReports.ts',import.meta.url),'utf8')
  const require=createRequire(import.meta.url)
  let created,clicked=0
  const response={type:'padron',rows:[{nombre:'=1+1',apellido:'+A',dni:'00123',nacimiento:'2000-01-01',
    telefono:'-123',email:'@test',cobertura:'A',afiliado:'004'}]}
  const context=vm.createContext({exports:{},require(name) {
    if(name==='./supabaseClient') return {isSupabaseConfigured:true,supabase:{functions:{invoke:async()=>({data:{success:true,report:response}})}}}
    return require(name)
  }, sessionStorage:{getItem:()=>null},Response,Blob,URL:{createObjectURL(blob){created=blob;return 'blob:test'},revokeObjectURL(){}},
  document:{createElement(){return {click(){clicked++}}}},setTimeout(fn){fn()},console })
  vm.runInContext(ts.transpile(file,{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,esModuleInterop:true}),context)
  await context.exports.downloadSofiaReport({type:'padron',includeArchived:false},()=>true)
  assert.equal(clicked,1)
  const ExcelJS=require('exceljs'), workbook=new ExcelJS.Workbook()
  await workbook.xlsx.load(Buffer.from(await created.arrayBuffer()))
  const row=workbook.getWorksheet('Padrón').getRow(2)
  assert.deepEqual(row.values.slice(1),['=1+1','+A','00123','2000-01-01','-123','@test','A','004'])
  assert.equal(row.getCell(1).type,ExcelJS.ValueType.String)
  await assert.rejects(context.exports.downloadSofiaReport({type:'padron',includeArchived:false},()=>false))
  assert.equal(clicked,1)
})
