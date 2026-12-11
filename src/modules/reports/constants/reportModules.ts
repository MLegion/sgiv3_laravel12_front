/**
 * Catálogo de MÓDULOS/PROCESOS para categorizar los reportes (el "quién lo pide").
 * `value` = lo que se guarda en `reports.module`; `label` = texto visible.
 * Mantener alineado con el backfill de la migración add_module_to_reports.
 */
export interface ReportModuleOption {
    value: string
    label: string
}

export const REPORT_MODULES: ReportModuleOption[] = [
    { value: 'sca',             label: 'SCA / Carga Académica' },
    { value: 'midocencia',      label: 'Mi Docencia' },
    { value: 'evd',             label: 'Evaluación Docente' },
    { value: 'school-services', label: 'Servicios Escolares' },
    { value: 'mobility',        label: 'Movilidad' },
    { value: 'tutoring',        label: 'Tutorías' },
    { value: 'social-service',  label: 'Servicio Social' },
    { value: 'advising',        label: 'Asesorías' },
    { value: 'general',         label: 'General' },
]

export const reportModuleLabel = (v?: string | null): string =>
    REPORT_MODULES.find(m => m.value === v)?.label ?? (v || '—')
