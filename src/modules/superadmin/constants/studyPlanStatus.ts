/**
 * Ciclo de vida del plan de estudio (SP-2). Espejo de
 * Modules\Superadmin\Domain\Enums\StudyPlanStatusEnum en el backend:
 * mantener labels y transiciones permitidas sincronizados con el enum PHP.
 */
export type StudyPlanStatus =
    | 'design'
    | 'pending_validation'
    | 'active'
    | 'deprecating'
    | 'closed'
    | 'archived'

export const STUDY_PLAN_STATUS_LABEL: Record<StudyPlanStatus, string> = {
    design: 'En diseño',
    pending_validation: 'Por validar',
    active: 'Activo',
    deprecating: 'Por deprecar',
    closed: 'Cerrado',
    archived: 'Archivado',
}

/** Clases Tailwind del badge por estado. */
export const STUDY_PLAN_STATUS_BADGE: Record<StudyPlanStatus, string> = {
    design: 'bg-slate-100 text-slate-600',
    pending_validation: 'bg-amber-100 text-amber-700',
    active: 'bg-emerald-100 text-emerald-700',
    deprecating: 'bg-orange-100 text-orange-700',
    closed: 'bg-zinc-200 text-zinc-700',
    archived: 'bg-slate-200 text-slate-500',
}

/** Texto de ayuda corto por estado (para tooltips / panel de transición). */
export const STUDY_PLAN_STATUS_HELP: Record<StudyPlanStatus, string> = {
    design: 'Capturando retícula, aún no usable.',
    pending_validation: 'Terminado, esperando aprobación.',
    active: 'Vigente — 1 por carrera; nuevo ingreso y alumnos actuales.',
    deprecating: 'En salida: ya no para nuevos, se mantiene para alumnos actuales.',
    closed: 'Fin de operación: solo histórico.',
    archived: 'Resguardo: solo histórico.',
}

/** Transiciones permitidas por estado (idéntico a allowedTransitions() del enum PHP). */
export const STUDY_PLAN_ALLOWED_TRANSITIONS: Record<StudyPlanStatus, StudyPlanStatus[]> = {
    design: ['pending_validation', 'archived'],
    pending_validation: ['active', 'design', 'archived'],
    active: ['deprecating', 'closed'],
    deprecating: ['active', 'closed'],
    closed: ['active', 'archived'],
    archived: ['design'],
}

export function studyPlanStatusLabel(status?: StudyPlanStatus | null): string {
    return status ? STUDY_PLAN_STATUS_LABEL[status] ?? status : '—'
}

export function allowedTransitions(status?: StudyPlanStatus | null): StudyPlanStatus[] {
    return status ? STUDY_PLAN_ALLOWED_TRANSITIONS[status] ?? [] : []
}
