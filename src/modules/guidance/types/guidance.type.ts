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
    /** Endpoint POST de carga masiva CSV, si el paso lo soporta. Null si no. */
    importEndpoint: string | null
    /** Columnas esperadas del CSV (para plantilla de ejemplo + ayuda). */
    importColumns: GuidanceImportColumn[]
    /** Paso opcional: no cuenta al progreso ni se resalta como "siguiente". */
    optional: boolean
    /** Subpasos numerados (mini-guía del paso), con imagen de apoyo opcional. */
    steps: GuidanceStep[]
}

/** Un subpaso numerado dentro de una entrada de guía. */
export interface GuidanceStep {
    /** Qué hacer en este subpaso. */
    text: string
    /** Imagen de apoyo (captura de pantalla). Ruta pública, p.ej. /img/guidance/xxx.png. Null si no hay. */
    image?: string | null
    /** Pie de la imagen. Null si no aplica. */
    caption?: string | null
}

/** Columna esperada en el CSV de importación de un paso. */
export interface GuidanceImportColumn {
    name: string
    required: boolean
    example: string
    /** Qué clave de negocio poner (para columnas de referencia). Null si no aplica. */
    hint?: string | null
}

/** Resultado de una importación masiva (espeja el resumen de los ImportHandler). */
export interface GuidanceImportResult {
    total: number
    applied: boolean
    created: number
    updated: number
    errors: Array<{ row: number; reason: string }>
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
