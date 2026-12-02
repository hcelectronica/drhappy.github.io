import type { SupabaseClient } from 'jsr:@supabase/supabase-js@2'

export type SofiaReportSpec = {
  type: 'padron' | 'atenciones'
  includeArchived: boolean
  from?: string
  to?: string
}

function validDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T12:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function parseSofiaReportSpec(input: unknown): SofiaReportSpec {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Informe inválido.')
  const data = input as Record<string, unknown>
  if (Object.keys(data).some(key => !['type', 'includeArchived', 'from', 'to'].includes(key))) throw new Error('El informe contiene filtros no disponibles.')
  if (data.type !== 'padron' && data.type !== 'atenciones') throw new Error('Tipo de informe no disponible.')
  if (data.includeArchived !== undefined && typeof data.includeArchived !== 'boolean') throw new Error('Filtro de archivo inválido.')
  if (data.from !== undefined && !validDate(data.from) || data.to !== undefined && !validDate(data.to)) throw new Error('Las fechas del informe son inválidas.')
  if (data.type === 'padron' && (data.from !== undefined || data.to !== undefined)) throw new Error('El padrón no admite filtro por fecha.')
  const from = typeof data.from === 'string' ? data.from : undefined
  const to = typeof data.to === 'string' ? data.to : undefined
  if (from && to && from > to) throw new Error('La fecha inicial no puede ser posterior a la final.')
  return { type: data.type, includeArchived: data.includeArchived === true, ...(from ? { from } : {}), ...(to ? { to } : {}) }
}

type Patient = Record<string, unknown>
const text = (value: unknown) => typeof value === 'string' || typeof value === 'number' ? String(value) : ''

function dateOf(value: unknown): string | null {
  if (typeof value !== 'string') return null
  if (validDate(value)) return value
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) || !validDate(value.slice(0, 10))) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date)
  const part = (name: string) => parts.find(item => item.type === name)?.value
  return `${part('year')}-${part('month')}-${part('day')}`
}

export function buildSofiaReport(patients: Patient[], spec: SofiaReportSpec) {
  if (spec.type === 'padron') {
    return { type: 'padron', rows: patients.map(patient => ({
      nombre: text(patient.nombre), apellido: text(patient.apellido), dni: text(patient.dni),
      nacimiento: text(patient.birthDate), telefono: text(patient.telefono), email: text(patient.email),
      cobertura: text(patient.obraSocial), afiliado: text(patient.numeroAfiliado),
    })) }
  }
  const monthly = new Map<string, { patients: Set<string>; count: number }>()
  const unique = new Set<string>()
  let total = 0, invalidDates = 0
  for (const patient of patients) {
    if (typeof patient.id !== 'string' || !patient.id) throw new Error('Hay una ficha sin identificación; no se puede calcular el informe.')
    if (patient.consultations != null && !Array.isArray(patient.consultations)) throw new Error('Hay una ficha con atenciones inválidas.')
    for (const entry of (patient.consultations ?? []) as unknown[]) {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) throw new Error('Hay una atención inválida.')
      const consultation = entry as Record<string, unknown>
      if (typeof consultation.id !== 'string' || !consultation.id) throw new Error('Hay una atención sin identificación.')
      if (consultation.id.startsWith('initial-')) continue
      const date = dateOf(consultation.date)
      if (!date) { invalidDates++; continue }
      if (spec.from && date < spec.from || spec.to && date > spec.to) continue
      const month = date.slice(0, 7)
      const item = monthly.get(month) ?? { patients: new Set<string>(), count: 0 }
      item.patients.add(patient.id); item.count++; monthly.set(month, item)
      unique.add(patient.id); total++
    }
  }
  return { type: 'atenciones', patients: unique.size, attentions: total, invalidDates,
    rows: [...monthly.entries()].sort(([a], [b]) => a.localeCompare(b))
      .map(([month, item]) => ({ month, patients: item.patients.size, attentions: item.count })) }
}

export async function loadSofiaReport(admin: SupabaseClient, professionalId: string, spec: SofiaReportSpec) {
  const { data: workspace, error } = await admin.from('user_workspaces').select('patients_json').eq('user_id', professionalId).maybeSingle()
  if (error) throw new Error('No se pudieron consultar las fichas.')
  if (!workspace || !Array.isArray(workspace.patients_json)) throw new Error('La lista de pacientes no está disponible.')
  const archives: Array<{ patient_id: string; patient: unknown }> = []
  for (let offset = 0; ; offset += 500) {
    const { data, error: archiveError } = await admin.from('dental_patient_archives')
      .select('patient_id,patient').eq('professional_id', professionalId).neq('state', 'active')
      .order('patient_id').range(offset, offset + 499)
    if (archiveError || !data) throw new Error('No se pudieron consultar los pacientes archivados.')
    archives.push(...data)
    if (data.length < 500) break
  }
  const hidden = new Set(archives.map(item => item.patient_id))
  const patients = new Map<string, Patient>()
  const add = (value: unknown) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Hay una ficha inválida.')
    const patient = value as Patient
    if (typeof patient.id !== 'string' || !patient.id) throw new Error('Hay una ficha sin identificación.')
    if (patient.ownerUserId && patient.ownerUserId !== professionalId) throw new Error('Hay una ficha con propietario inconsistente.')
    if (patients.has(patient.id)) throw new Error('Hay fichas con identificadores repetidos.')
    patients.set(patient.id, patient)
  }
  for (const patient of workspace?.patients_json ?? []) {
    if (spec.includeArchived || !hidden.has(patient?.id)) add(patient)
  }
  if (spec.includeArchived) {
    for (const archive of archives) if (!patients.has(archive.patient_id)) {
      if (!archive.patient || typeof archive.patient !== 'object' || (archive.patient as Patient).id !== archive.patient_id) throw new Error('Hay un archivo de paciente inconsistente.')
      add(archive.patient)
    }
  }
  return buildSofiaReport([...patients.values()], spec)
}
