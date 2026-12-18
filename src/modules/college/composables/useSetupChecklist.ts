import { ref } from 'vue'
import { fetchSetupChecklist, type SetupChecklist } from '@/modules/college/services/college-setup.service'

/**
 * Estado compartido del checklist de puesta en marcha, para que el banner y la
 * tarjeta del Inicio no dupliquen la petición. Un solo fetch en vuelo; se puede
 * refrescar tras completar un paso. Solo aplica al COLLEGE_ADMIN (el backend
 * devuelve applies=false para los demás → los componentes no muestran nada).
 */
const data = ref<SetupChecklist | null>(null)
let inflight: Promise<SetupChecklist> | null = null

export function useSetupChecklist() {
    async function load(force = false): Promise<SetupChecklist | null> {
        if (data.value && !force) return data.value
        if (!inflight) {
            inflight = fetchSetupChecklist().finally(() => { inflight = null })
        }
        try {
            data.value = await inflight
        } catch {
            data.value = { applies: false, done: 0, total: 0, next: null, steps: [] }
        }
        return data.value
    }

    return { data, load }
}
