import { api } from '@/shared/services/api'
import { API } from '@/shared/api'
import type { GuidanceImportResult, GuidanceResponse } from '../types/guidance.type'

/** Trae la guía contextual del usuario (filtrada por rol/módulo/etapa en el backend). */
export async function fetchGuidance(): Promise<GuidanceResponse> {
    const { data } = await api.get(API.GUIDANCE_API.list)
    return data as GuidanceResponse
}

/**
 * Sube un CSV al endpoint de carga masiva de un paso (el endpoint lo declara el
 * backend en la entrada de guía). Devuelve el resumen creados/actualizados/errores.
 */
export async function importStepCsv(endpoint: string, file: File): Promise<GuidanceImportResult> {
    const fd = new FormData()
    fd.append('file', file)
    const { data } = await api.post(endpoint, fd)
    return data as GuidanceImportResult
}
