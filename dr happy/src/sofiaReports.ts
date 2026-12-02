import { supabase, isSupabaseConfigured } from './supabaseClient'

export interface SofiaReportSpec {
  type: 'padron' | 'atenciones'
  includeArchived: boolean
  from?: string
  to?: string
}

type PadronRow = {
  nombre: string; apellido: string; dni: string; nacimiento: string
  telefono: string; email: string; cobertura: string; afiliado: string
}
type Report =
  | { type: 'padron'; rows: PadronRow[] }
  | { type: 'atenciones'; patients: number; attentions: number; invalidDates: number
      rows: Array<{ month: string; patients: number; attentions: number }> }

export function reportDescription(spec: SofiaReportSpec): string {
  const archive = spec.includeArchived ? 'incluye archivados' : 'sin archivados'
  if (spec.type === 'padron') return `Padrón completo de pacientes: ${archive}. Incluye nombre, apellido, DNI, nacimiento, teléfono, email, obra social y número de afiliado.`
  return `Evoluciones registradas: ${spec.from || 'sin fecha inicial'} a ${spec.to || 'sin fecha final'} (límites incluidos, hora de Buenos Aires); ${archive}. Excluye la primera carga automática.`
}

export async function downloadSofiaReport(spec: SofiaReportSpec, canDownload: () => boolean): Promise<void> {
  if (!isSupabaseConfigured || !supabase) throw new Error('No hay conexión para generar el informe.')
  const sessionToken = sessionStorage.getItem('drhappy-professional-session') || ''
  const { data, error } = await supabase.functions.invoke('workspace-data', {
    body: { action: 'sofia-report', report: spec },
    headers: sessionToken ? { 'x-drhappy-session': sessionToken } : undefined,
  })
  if (error) {
    if (error.context instanceof Response) {
      const body: unknown = await error.context.json().catch(() => null)
      if (body && typeof body === 'object' && 'message' in body && typeof body.message === 'string') throw new Error(body.message)
    }
    throw new Error('No se pudo consultar la información para el Excel.')
  }
  if (!data?.success || !data.report || data.report.type !== spec.type || !Array.isArray(data.report.rows)) {
    throw new Error(typeof data?.message === 'string' ? data.message : 'El informe recibido no es válido.')
  }
  const report = data.report as Report
  const { default: ExcelJS } = await import('exceljs')
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet(spec.type === 'padron' ? 'Padrón' : 'Atenciones')
  if (report.type === 'padron') {
    sheet.columns = [
      { header: 'Nombre', key: 'nombre', width: 22 }, { header: 'Apellido', key: 'apellido', width: 22 },
      { header: 'DNI', key: 'dni', width: 18 }, { header: 'Nacimiento', key: 'nacimiento', width: 18 },
      { header: 'Teléfono', key: 'telefono', width: 20 }, { header: 'Email', key: 'email', width: 30 },
      { header: 'Obra social', key: 'cobertura', width: 24 }, { header: 'Afiliado', key: 'afiliado', width: 20 },
    ]
    for (const row of report.rows) sheet.addRow(row)
  } else {
    sheet.addRow(['Informe de evoluciones registradas'])
    sheet.addRow([reportDescription(spec)])
    sheet.addRow(['Pacientes distintos (total del período)', report.patients])
    sheet.addRow(['Atenciones (total del período)', report.attentions])
    sheet.addRow(['Evoluciones excluidas por fecha inválida o ausente (sin filtrar por período)', report.invalidDates])
    sheet.addRow([])
    sheet.addRow(['Mes', 'Pacientes distintos del mes', 'Atenciones'])
    for (const row of report.rows) sheet.addRow([row.month, row.patients, row.attentions])
    sheet.getColumn(1).width = 45; sheet.getColumn(2).width = 30; sheet.getColumn(3).width = 20
  }
  const bytes = await workbook.xlsx.writeBuffer()
  if (!canDownload()) throw new Error('La sesión cambió. Volvé a solicitar el informe.')
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
  const link = document.createElement('a')
  link.href = url; link.download = `drhappy-${spec.type}.xlsx`; link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
