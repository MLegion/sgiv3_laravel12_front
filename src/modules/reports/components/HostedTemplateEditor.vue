<template>
    <div class="border rounded-xl bg-white shadow-sm overflow-hidden">
        <div class="px-5 py-3 bg-gradient-to-r from-blue-50 to-indigo-50 border-b flex items-center justify-between gap-3">
            <div class="flex items-center gap-2">
                <svg class="w-5 h-5 text-blue-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
                </svg>
                <h3 class="text-sm font-black uppercase text-blue-900">Plantilla de reporte</h3>
                <span
                    class="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full"
                    :class="mode === 'edit' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'"
                >{{ mode === 'edit' ? 'Edición' : 'Solo lectura' }}</span>
            </div>

            <!-- Controles FUERA del documento de Nubofi -->
            <div class="flex items-center gap-2">
                <button
                    type="button"
                    class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-slate-600 text-xs font-semibold hover:bg-slate-50"
                    title="Historial de cambios de la plantilla"
                    @click="openHistory"
                >
                    <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
                    Historial
                </button>
                <button
                    v-if="mode === 'view'"
                    type="button"
                    :disabled="loading || copying"
                    class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-slate-600 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50"
                    title="Copia el diseño .nofr de otro reporte (no toca tus DAOs ni firmantes)"
                    @click="openPicker"
                >
                    <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"/></svg>
                    {{ copying ? 'Copiando…' : 'Usar plantilla de…' }}
                </button>
                <button
                    v-if="mode === 'view'"
                    type="button"
                    :disabled="loading"
                    class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-50"
                    @click="open('edit')"
                >
                    <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>
                    {{ loading ? 'Abriendo…' : 'Editar' }}
                </button>
                <button
                    v-else
                    type="button"
                    :disabled="loading"
                    class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-slate-600 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50"
                    @click="open('view')"
                >
                    {{ loading ? 'Cargando…' : 'Salir de edición' }}
                </button>
            </div>
        </div>

        <div class="p-5">
            <p v-if="error" class="mb-3 text-sm text-red-600 bg-red-50 border border-red-200 rounded px-3 py-2">{{ error }}</p>

            <div v-if="loading && !hostedUrl" class="h-[70vh] flex items-center justify-center text-sm text-slate-400">
                Cargando documento…
            </div>

            <iframe
                v-if="hostedUrl"
                :key="hostedUrl"
                :src="hostedUrl"
                class="w-full rounded-lg border border-slate-200 bg-slate-50 transition-[height]"
                :class="mode === 'edit' ? 'h-[82vh]' : 'h-[70vh]'"
                title="Plantilla de reporte (Nubofi)"
                sandbox="allow-scripts allow-same-origin allow-forms allow-downloads allow-popups allow-popups-to-escape-sandbox allow-modals"
            ></iframe>
        </div>

        <!-- Modal: usar la plantilla .nofr de otro reporte -->
        <BaseModal :model-value="pickerOpen" @update:model-value="pickerOpen = $event" title="Usar plantilla de otro reporte" size="md">
            <div class="space-y-3">
                <p class="text-[11px] text-slate-500 leading-snug">
                    Copia el <strong>diseño de la plantilla</strong> de otro reporte a éste.
                    <strong>No</strong> toca tus DAOs ni firmantes — solo el documento. Revisa que los
                    campos colocados en la plantilla coincidan con tus DAOs.
                </p>
                <div v-if="available.length === 0" class="p-4 text-center text-[11px] text-slate-400 italic border border-dashed rounded">
                    No hay otros reportes con plantilla disponibles.
                </div>
                <select v-else v-model="selectedSource"
                    class="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500">
                    <option :value="null" disabled>— elige un reporte —</option>
                    <option v-for="r in available" :key="r.id" :value="r.id">
                        {{ r.name }}{{ r.code ? ' (' + r.code + ')' : '' }}
                    </option>
                </select>
            </div>
            <template #footer>
                <button class="px-4 py-2 text-xs font-bold rounded-lg border hover:bg-white uppercase" @click="pickerOpen = false">Cancelar</button>
                <button class="px-4 py-2 text-xs font-bold rounded-lg bg-blue-600 text-white hover:bg-blue-700 uppercase disabled:opacity-50"
                    :disabled="!selectedSource || copying" @click="doCopyTemplate">
                    {{ copying ? 'Copiando…' : 'Usar esta plantilla' }}
                </button>
            </template>
        </BaseModal>

        <!-- Modal: historial de cambios -->
        <BaseModal :model-value="historyOpen" @update:model-value="historyOpen = $event" title="Historial de cambios" size="lg">
            <div class="space-y-2">
                <p class="text-[11px] text-slate-500">
                    Versiones guardadas de la plantilla (se conservan las últimas 20). Puedes
                    <strong>restaurar</strong> o <strong>descargar</strong> una versión.
                </p>
                <div v-if="historyLoading" class="py-6 text-center text-xs text-slate-400">Cargando…</div>
                <div v-else-if="historyItems.length === 0" class="py-6 text-center text-[12px] text-slate-400 italic border border-dashed rounded-lg">
                    Sin versiones todavía. Se crean al guardar cambios en el editor.
                </div>
                <table v-else class="w-full text-xs">
                    <thead class="text-[10px] uppercase text-slate-400 border-b">
                        <tr><th class="text-left py-1.5">Fecha</th><th class="text-left">Autor</th><th class="text-right">Tamaño</th><th></th></tr>
                    </thead>
                    <tbody>
                        <tr v-for="v in historyItems" :key="v.id" class="border-b last:border-0 hover:bg-slate-50">
                            <td class="py-2">
                                {{ formatDate(v.created_at) }}
                                <span v-if="v.exit_save" class="ml-1 text-[9px] px-1 py-0.5 rounded bg-slate-100 text-slate-500 uppercase">cierre</span>
                                <span v-if="v.note" class="block text-[10px] text-slate-400">{{ v.note }}</span>
                            </td>
                            <td>{{ v.user }}</td>
                            <td class="text-right text-slate-500">{{ formatSize(v.size) }}</td>
                            <td class="text-right whitespace-nowrap">
                                <button class="px-2 py-1 text-[11px] rounded border text-slate-600 hover:bg-white" @click="downloadVersion(v.id)">Descargar</button>
                                <button class="ml-1 px-2 py-1 text-[11px] rounded bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50"
                                    :disabled="restoringId === v.id" @click="restoreVersion(v.id)">
                                    {{ restoringId === v.id ? '…' : 'Restaurar' }}
                                </button>
                                <button class="ml-1 px-2 py-1 text-[11px] rounded border border-rose-200 text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                                    :disabled="deletingId === v.id" @click="deleteVersion(v.id)" title="Eliminar esta versión del historial">
                                    {{ deletingId === v.id ? '…' : 'Eliminar' }}
                                </button>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
            <template #footer>
                <button class="px-4 py-2 text-xs font-bold rounded-lg border hover:bg-white uppercase" @click="historyOpen = false">Cerrar</button>
            </template>
        </BaseModal>
    </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { api } from '@/shared/services/api'
import { API } from '@/shared/api'
import BaseModal from '@/app/components/ui/modal/BaseModal.vue'
import { useToast } from '@/app/composables/useToast'
import { useConfirm } from '@/app/composables/useConfirm'

const props = defineProps<{ reportId: string | number }>()
const emit = defineEmits<{
    (e: 'saved'): void
    /** true cuando el documento se abre en modo edición (el padre expande el editor). */
    (e: 'editing', value: boolean): void
}>()

const mode = ref<'view' | 'edit'>('view')
const loading = ref(false)
const error = ref<string | null>(null)
const hostedUrl = ref<string | null>(null)
let nubofiOrigin = ''

// "Usar plantilla de otro reporte": copia solo el .nofr, sin tocar DAOs/firmantes.
const pickerOpen = ref(false)
const copying = ref(false)
const available = ref<Array<{ id: number; name: string; code: string | null }>>([])
const selectedSource = ref<number | null>(null)

// ── Historial de cambios ──────────────────────────────────────────────────
interface VersionRow { id: number; size: number; user: string; exit_save: boolean; note: string | null; created_at: string }
const historyOpen = ref(false)
const historyLoading = ref(false)
const historyItems = ref<VersionRow[]>([])
const restoringId = ref<number | null>(null)
const deletingId = ref<number | null>(null)

function formatDate(s: string): string {
    const d = new Date((s || '').replace(' ', 'T'))
    return isNaN(d.getTime()) ? (s || '') : d.toLocaleString()
}
function formatSize(b: number): string {
    return b >= 1024 ? (b / 1024).toFixed(1) + ' KB' : b + ' B'
}

async function openHistory() {
    historyOpen.value = true
    historyLoading.value = true
    try {
        const { data } = await api.get(API.REPORTS_API.reports.versions(props.reportId))
        historyItems.value = data?.data ?? []
    } catch {
        useToast().error('No se pudo cargar el historial.')
    } finally {
        historyLoading.value = false
    }
}

async function restoreVersion(versionId: number) {
    const ok = await useConfirm().confirm({
        title: 'Restaurar versión',
        message: 'La plantilla volverá a esta versión. El estado actual se guardará antes como una versión ("Estado anterior"), para que no se pierda. ¿Continuar?',
        confirmText: 'Restaurar',
    })
    if (!ok) return
    restoringId.value = versionId
    try {
        await api.post(API.REPORTS_API.reports.versionRestore(props.reportId, versionId))
        useToast().success('Versión restaurada.')
        historyOpen.value = false
        emit('saved')
        await open(mode.value)   // recarga el editor con la versión restaurada
    } catch (e: any) {
        useToast().error(e?.response?.data?.message ?? 'No se pudo restaurar.')
    } finally {
        restoringId.value = null
    }
}

async function deleteVersion(versionId: number) {
    const ok = await useConfirm().confirm({
        title: 'Eliminar versión',
        message: 'Se eliminará esta versión del historial de forma permanente. Esta acción no se puede deshacer. ¿Continuar?',
        confirmText: 'Eliminar',
        variant: 'danger',
    })
    if (!ok) return
    deletingId.value = versionId
    try {
        await api.delete(API.REPORTS_API.reports.versionDelete(props.reportId, versionId))
        historyItems.value = historyItems.value.filter(v => v.id !== versionId)
        useToast().success('Versión eliminada.')
    } catch (e: any) {
        useToast().error(e?.response?.data?.message ?? 'No se pudo eliminar la versión.')
    } finally {
        deletingId.value = null
    }
}

async function downloadVersion(versionId: number) {
    try {
        const res = await api.get(API.REPORTS_API.reports.versionDownload(props.reportId, versionId), { responseType: 'blob' })
        const url = URL.createObjectURL(res.data as Blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `version-${versionId}.nofr`
        a.click()
        URL.revokeObjectURL(url)
    } catch {
        useToast().error('No se pudo descargar la versión.')
    }
}

async function openPicker() {
    selectedSource.value = null
    try {
        const { data } = await api.get(API.REPORTS_API.reports.templatesAvailable(props.reportId))
        available.value = data?.data ?? []
        pickerOpen.value = true
    } catch {
        useToast().error('No se pudieron cargar los reportes con plantilla.')
    }
}

async function doCopyTemplate() {
    if (!selectedSource.value) return
    copying.value = true
    try {
        await api.post(API.REPORTS_API.reports.copyTemplateFrom(props.reportId), { source_id: selectedSource.value })
        pickerOpen.value = false
        useToast().success('Plantilla copiada. Ajusta los campos a tus DAOs y edítala.')
        emit('saved')          // el padre marca hasTemplate = true
        await open('view')     // recarga el iframe con la nueva plantilla
    } catch (e: any) {
        useToast().error(e?.response?.data?.message ?? 'No se pudo copiar la plantilla.')
    } finally {
        copying.value = false
    }
}

/** Abre la plantilla en el modo dado: 'view' (solo lectura) o 'edit' (editable). */
async function open(m: 'view' | 'edit') {
    loading.value = true
    error.value = null
    try {
        const { data } = await api.post(API.REPORTS_API.reports.editorSession(props.reportId), { mode: m })
        const url = data?.hostedUrl ?? null
        if (!url) throw new Error('empty')
        try { nubofiOrigin = new URL(url).origin } catch { nubofiOrigin = '' }
        window.addEventListener('message', onMessage)
        hostedUrl.value = url   // :key fuerza recarga del iframe con el nuevo token
        mode.value = m
        emit('editing', m === 'edit')
    } catch (e: any) {
        error.value = e?.response?.data?.message
            ?? 'No se pudo abrir la plantilla. Verifica que Nubofi esté configurado y disponible.'
    } finally {
        loading.value = false
    }
}

// Nubofi emite postMessages: al guardar ('saved') y para renovar el token WOPI antes/al
// expirar ('nubofi:renew-token'). Sin renovación, una sesión larga perdía trabajo (PutFile
// y /dataset devolvían 401 al caducar el token ~10h). Ver §8 de sgiv3-wopi-requisitos.
function onMessage(ev: MessageEvent) {
    if (nubofiOrigin && ev.origin !== nubofiOrigin) return
    const t = typeof ev.data === 'object' ? (ev.data?.type ?? ev.data?.event) : ev.data
    if (t === 'save' || t === 'saved' || t === 'document-saved') {
        emit('saved')
        return
    }
    if (t === 'nubofi:renew-token') {
        void renewToken(ev)
    }
}

/** Emite un access_token WOPI fresco (sesión Sanctum viva en el host) y lo devuelve al iframe. */
async function renewToken(ev: MessageEvent) {
    try {
        const { data } = await api.post(API.REPORTS_API.reports.editorSession(props.reportId), { mode: mode.value })
        const token = data?.accessToken
        if (!token) return
        const target = ev.source as Window | null
        target?.postMessage({ type: 'nubofi:token', token }, ev.origin || '*')
    } catch {
        // Silencioso: Nubofi ya muestra su banner de "sesión por expirar" como respaldo.
    }
}

onMounted(() => open('view'))   // por defecto: mostrar el documento en solo lectura
onBeforeUnmount(() => window.removeEventListener('message', onMessage))
</script>
