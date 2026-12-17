import { api } from '@/shared/services/api'
import { API } from '@/shared/api'
import type { GuidanceResponse } from '../types/guidance.type'

/** Trae la guía contextual del usuario (filtrada por rol/módulo/etapa en el backend). */
export async function fetchGuidance(): Promise<GuidanceResponse> {
    const { data } = await api.get(API.GUIDANCE_API.list)
    return data as GuidanceResponse
}
