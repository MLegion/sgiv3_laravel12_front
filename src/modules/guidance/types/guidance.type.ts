/** Un paso de guía/ayuda (acción con estado, o informativo). Espeja GuidanceEntry::toArray del backend. */
export interface GuidanceEntry {
    id: string
    stage: string
    stageLabel: string
    title: string
    instructions: string
    type: 'action' | 'info'
    actionRoute: string | null
    docUrl: string | null
    state: 'done' | 'pending' | null
    order: number
    /** Aviso ámbar (dato pendiente) aunque el paso esté "done". Null si no aplica. */
    alert: string | null
}

/** Grupo de ayuda de un módulo/proceso dentro de una etapa. */
export interface GuidanceGroup {
    key: string
    label: string
    entries: GuidanceEntry[]
}

/** Etapa del periodo con sus grupos de ayuda. `current` = etapa vigente (o ANYTIME). */
export interface GuidanceStage {
    stage: string
    stageLabel: string
    current: boolean
    groups: GuidanceGroup[]
}

export interface GuidanceResponse {
    stages: GuidanceStage[]
}
