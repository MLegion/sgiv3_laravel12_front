<template>
    <div ref="el"
        class="w-12 h-16 rounded border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center shrink-0"
        :title="src ? 'Vista previa de la plantilla' : 'Sin miniatura'">
        <img v-if="src" :src="src" class="w-full h-full object-cover object-top" :alt="`Miniatura del reporte ${reportId}`" />
        <svg v-else-if="loading" class="w-4 h-4 animate-spin text-slate-300" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
        </svg>
        <svg v-else class="w-5 h-5 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M9 12h6m-6 4h6m2 4H7a2 2 0 01-2-2V6a2 2 0 012-2h7l5 5v11a2 2 0 01-2 2z" />
        </svg>
    </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { api } from '@/shared/services/api'
import { API } from '@/shared/api'

const props = defineProps<{
    reportId: number | string
    /** Solo los reportes `.nofr` tienen miniatura; si es false no se intenta (evita 404s). */
    enabled?: boolean
}>()

const el = ref<HTMLElement | null>(null)
const src = ref('')
const loading = ref(false)
let io: IntersectionObserver | null = null

async function load() {
    if (src.value || loading.value || props.enabled === false) return
    loading.value = true
    try {
        const res = await api.get(API.REPORTS_API.reports.thumbnail(props.reportId), { responseType: 'blob' })
        src.value = URL.createObjectURL(res.data as Blob)
    } catch {
        /* 404 (sin plantilla guardada / no se pudo) → placeholder */
    } finally {
        loading.value = false
    }
}

onMounted(() => {
    // Lazy: solo se pide (y se genera en el server) cuando la fila entra en viewport.
    io = new IntersectionObserver((entries) => {
        if (entries[0]?.isIntersecting) {
            void load()
            io?.disconnect()
        }
    }, { rootMargin: '100px' })
    if (el.value) io.observe(el.value)
})

onBeforeUnmount(() => {
    io?.disconnect()
    if (src.value) URL.revokeObjectURL(src.value)
})
</script>
