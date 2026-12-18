import { api } from '@/shared/services/api'
import { apiUrl } from '@/shared/api/config'

/** Estado del onboarding para el guardián del router. */
export interface CollegeSetupStatus {
    applies: boolean
    completed: boolean
    /** ¿El asistente ya se auto-mostró una vez? El guard solo lo fuerza mientras sea false. */
    shown: boolean
}

/** Información institucional del colegio para prellenar el asistente. */
export interface CollegeSetupInfo {
    college: {
        id: number
        name: string
        short_name: string | null
        cct: string | null
        address: string | null
        geo_settlement_id: number | null
        postal_code: string | null
        state: string | null
        municipality: string | null
        city: string | null
        colony: string | null
    }
    completed: boolean
}

export async function fetchSetupStatus(): Promise<CollegeSetupStatus> {
    const { data } = await api.get<CollegeSetupStatus>(apiUrl('/college/setup/status'))
    return data
}

export async function fetchSetup(): Promise<CollegeSetupInfo> {
    const { data } = await api.get<CollegeSetupInfo>(apiUrl('/college/setup'))
    return data
}

export async function updateSetupInfo(payload: {
    name?: string | null
    short_name?: string | null
    cct?: string | null
    address: string
    geo_settlement_id: number
}): Promise<CollegeSetupInfo> {
    const { data } = await api.put<CollegeSetupInfo>(apiUrl('/college/setup/info'), payload)
    return data
}

export async function completeSetup(): Promise<{ completed: boolean }> {
    const { data } = await api.post<{ completed: boolean }>(apiUrl('/college/setup/complete'), {})
    return data
}

/** Marca que el asistente ya se auto-mostró una vez (idempotente en el backend). */
export async function markSetupSeen(): Promise<{ shown: boolean }> {
    const { data } = await api.post<{ shown: boolean }>(apiUrl('/college/setup/seen'), {})
    return data
}

/** Un paso del checklist de puesta en marcha (espeja GuidanceEntry::toArray). */
export interface SetupChecklistStep {
    id: string
    title: string
    instructions: string
    state: 'done' | 'pending' | null
    actionRoute: string | null
    alert: string | null
    order: number
}

export interface SetupChecklist {
    applies: boolean
    done: number
    total: number
    next: { title: string; route: string | null } | null
    steps: SetupChecklistStep[]
}

/** Progreso del checklist de puesta en marcha (banner + tarjeta del Inicio). */
export async function fetchSetupChecklist(): Promise<SetupChecklist> {
    const { data } = await api.get<SetupChecklist>(apiUrl('/college/setup/checklist'))
    return data
}
