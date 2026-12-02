import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import vm from 'node:vm'
import ts from 'typescript'

const app = await readFile(new URL('../src/App.tsx', import.meta.url), 'utf8')
const start = app.indexOf('  async function refreshWorkspaceAfterSofia(')
const source = app.slice(start, app.indexOf('  async function handleSofiaReportDownload()', start))
function fixture() {
  const patient = { id:'p1', nombre:'Ana', apellido:'Prueba' }
  const snapshot = { patients:[patient], availablePatients:[patient], appointments:[], treatmentLedger:[],
    selectedPatientId:'p1', patientFormUnlocked:true, dentalDirty:false }
  const writes = {}, errors = [], notices = []
  let release
  const c = { sessionGenerationRef:{current:1}, SESSION_USER_KEY:'user', SESSION_TOKEN_KEY:'token',
    localStorage:{getItem:()=> 'doctor',setItem(){}}, sessionStorage:{getItem:()=>null},
    workspaceSaveQueueRef:{current:Promise.resolve()}, workspaceSaveFailedRef:{current:false},
    sofiaWorkspaceRef:{current:snapshot}, sofiaRefreshRequestRef:{current:0}, appointmentModalOpenRef:{current:false},
    loadWorkspaceData:()=>new Promise(resolve=>{release=resolve}),
    normalizeRemotePatient:value=>value, normalizeAppointmentRecord:value=>value, normalizeTreatmentLedgerEntry:value=>value,
    sortPatientsByName:value=>value, appointmentSortKey:value=>value.scheduledDate+value.scheduledTime,
    linkAppointmentsToPatients:value=>value, readPatientArchives:value=>value, clearArchivedPatientCaches:()=>{},
    patientIndexStorageKey:()=>'', patientGlobalStorageKey:()=>'', appointmentsStorageKey:()=>'', treatmentLedgerStorageKey:()=>'',
    setArchivedPatients:value=>{writes.archives=value}, setPatients:value=>{writes.patients=value},
    setAvailablePatients:value=>{writes.available=value}, setAppointments:value=>{writes.appointments=value},
    setTreatmentLedger:value=>{writes.ledger=value}, setAppNotice:value=>notices.push(value),
    setAppError:value=>errors.push(value), console:{error(){}},
  }
  vm.runInNewContext(ts.transpile(source,{target:ts.ScriptTarget.ES2022}),c)
  const response = {success:true,professional:{id:'doctor'},workspace:{user_id:'doctor',patients_json:[{...patient}],
    appointments_json:[{scheduledDate:'2026-12-03',scheduledTime:'09:00'}],treatment_ledger_json:[]},archivedPatients:[]}
  return {c,patient,snapshot,writes,errors,notices,response,async begin(){
    const pending=c.refreshWorkspaceAfterSofia('doctor',1,null)
    await new Promise(resolve=>setImmediate(resolve))
    return {finish:async(value=response)=>{release(value);await pending}}
  }}
}
test('background refresh keeps the selected draft and applies new appointments without resetting the session',async()=>{
  const h=fixture(); const pending=await h.begin(); await pending.finish()
  assert.equal(h.writes.patients[0],h.patient)
  assert.equal(h.writes.appointments.length,1)
  assert.equal(h.c.sessionGenerationRef.current,1)
  assert.deepEqual(h.errors,[])
})
test('changed selected patient is deferred while editing, with an explicit notice',async()=>{
  const h=fixture(); h.response.workspace.patients_json[0].nombre='Actualizado'
  const pending=await h.begin(); await pending.finish()
  assert.equal(h.writes.patients,undefined)
  assert.match(h.errors[0],/ficha abierta cambió/)
})
test('changed session or pending local save cannot apply stale data',async()=>{
  const h=fixture(); const pending=await h.begin(); h.c.sessionGenerationRef.current=2; await pending.finish()
  assert.equal(h.writes.patients,undefined); assert.deepEqual(h.errors,[])
  const other=fixture(); const next=await other.begin()
  other.c.workspaceSaveQueueRef.current=Promise.resolve()
  await next.finish()
  assert.equal(other.writes.patients,undefined); assert.match(other.errors[0],/cambió/)
})
test('local edits during a refresh are not replaced, and an open appointment editor is preserved',async()=>{
  const h=fixture(); const pending=await h.begin()
  h.c.sofiaWorkspaceRef.current={...h.snapshot,patients:[{id:'edited'}]}
  await pending.finish()
  assert.equal(h.writes.patients,undefined); assert.match(h.errors[0],/cambió/)
  const other=fixture(); other.c.appointmentModalOpenRef.current=true
  const next=await other.begin(); await next.finish()
  assert.equal(other.writes.appointments,undefined); assert.equal(other.errors.length,0)
})
test('a later refresh supersedes an older response',async()=>{
  const h=fixture(); const releases=[]
  h.c.loadWorkspaceData=()=>new Promise(resolve=>releases.push(resolve))
  const first=h.c.refreshWorkspaceAfterSofia('doctor',1,null)
  await new Promise(resolve=>setImmediate(resolve))
  const second=h.c.refreshWorkspaceAfterSofia('doctor',1,null)
  await new Promise(resolve=>setImmediate(resolve))
  releases[1](h.response); await second
  const applied=h.writes.patients
  releases[0]({...h.response,workspace:{...h.response.workspace,patients_json:[]}}); await first
  assert.equal(h.writes.patients,applied); assert.equal(h.errors.length,0)
})
test('failed or mismatched workspace updates preserve the current screen and report the error',async()=>{
  for (const response of [{success:false,message:'Red no disponible'},
    {success:true,professional:{id:'other'},workspace:{user_id:'other'}}]) {
    const h=fixture(); const pending=await h.begin(); await pending.finish(response)
    assert.equal(h.writes.patients,undefined); assert.equal(h.errors.length,1)
  }
})
