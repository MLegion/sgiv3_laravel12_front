<template>
    <div class="max-w-5xl space-y-6">
        <div>
            <h1 class="text-xl font-semibold text-slate-800">PANEL DE ADMISIÓN</h1>
            <p class="text-sm text-slate-500 mt-1">Todo el proceso en una sola vista: dónde estás, qué sigue y cuántos faltan.</p>
        </div>

        <!-- Preparación: accesos directos (sin estado, navegacional) -->
        <div class="bg-white border rounded-xl shadow-sm p-5">
            <h3 class="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-3">Preparación</h3>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <RouterLink
                    v-for="p in prepLinks" :key="p.route" :to="p.route"
                    class="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-sm text-slate-600 hover:border-blue-300 hover:bg-blue-50/40 transition"
                >
                    <component :is="p.icon" class="w-4 h-4 text-slate-400" />
                    {{ p.label }}
                </RouterLink>
            </div>
        </div>

        <!-- En curso -->
        <div>
            <h3 class="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-3">En curso</h3>

            <div v-if="loading" class="grid grid-cols-2 lg:grid-cols-3 gap-3">
                <div v-for="n in 6" :key="n" class="rounded-xl border border-slate-200 bg-white p-4">
                    <div class="h-8 w-16 rounded bg-slate-200 animate-pulse motion-reduce:animate-none"></div>
                    <div class="h-3 w-28 rounded bg-slate-100 animate-pulse motion-reduce:animate-none mt-3"></div>
                </div>
            </div>

            <div v-else class="grid grid-cols-2 lg:grid-cols-3 gap-3">
                <RouterLink
                    v-for="t in tiles" :key="t.label" :to="t.route"
                    class="block rounded-xl border p-4 transition hover:shadow-sm"
                    :class="tileBg(t.tone)"
                >
                    <p class="text-3xl font-bold tabular-nums" :class="tileText(t.tone)">{{ fmt(t.value) }}</p>
                    <p class="text-xs mt-1 text-slate-500 flex items-center gap-1.5">
                        {{ t.label }}
                        <span v-if="t.tone === 'next'" class="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">siguiente</span>
                    </p>
                    <p class="text-xs font-semibold mt-2" :class="tileCta(t.tone)">{{ t.cta }} →</p>
                </RouterLink>
            </div>
        </div>

        <!-- Puente a Servicios Escolares -->
        <div class="rounded-xl border border-dashed border-blue-300 bg-blue-50/50 p-5">
            <h3 class="text-[11px] font-bold text-blue-700 uppercase tracking-widest mb-2">⇢ Puente a Servicios Escolares</h3>
            <div class="flex items-center gap-4 flex-wrap">
                <p class="text-3xl font-bold text-blue-700 tabular-nums">{{ fmt(porInscribir) }}</p>
                <div class="flex-1 min-w-[220px]">
                    <p class="text-sm text-slate-700">aspirantes <strong>admitidos</strong> esperan inscripción de nuevo ingreso.</p>
                    <p class="text-xs text-slate-500 mt-0.5">Servicios Escolares los inscribe como alumnos (les asigna número de control y grupo).</p>
                </div>
                <RouterLink
                    to="/school-services/enrollment-dashboard"
                    class="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition"
                >Ir a Inscripción de nuevo ingreso →</RouterLink>
            </div>
        </div>

        <!-- Cierre -->
        <div class="rounded-xl border border-amber-200 bg-amber-50 p-5 flex items-center gap-4 flex-wrap">
            <div class="flex-1 min-w-[240px]">
                <h3 class="text-[11px] font-bold text-amber-700 uppercase tracking-widest mb-1">Cierre del proceso</h3>
                <p class="text-sm text-amber-800">Al terminar: consulta los reportes y cierra el periodo (genera las constancias de los cuidadores del examen).</p>
            </div>
            <RouterLink to="/admissions/reports/statistics" class="px-4 py-2 rounded-lg border border-amber-300 bg-white text-amber-800 text-sm font-semibold hover:bg-amber-100 transition">Ver reportes</RouterLink>
            <RouterLink to="/admissions/config" class="px-4 py-2 rounded-lg bg-amber-600 text-white text-sm font-semibold hover:bg-amber-700 transition">Cerrar proceso</RouterLink>
        </div>
    </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { api } from '@/shared/services/api'
import { API } from '@/shared/api'
import {
    Cog6ToothIcon, CalendarDaysIcon, RectangleStackIcon, DocumentTextIcon,
} from '@heroicons/vue/24/outline'

type Tone = 'default' | 'warn' | 'next'
interface Tile { label: string; value: number | null; route: string; cta: string; tone: Tone }

const loading     = ref(true)
const total       = ref<number | null>(null)   // aspirantes registrados
const listos      = ref<number | null>(null)   // con resultado, sin admitir
const porInscribir = ref<number | null>(null)  // admitidos, sin inscribir
const docs        = ref<number | null>(null)   // documentos por validar
const porCargar   = ref<number | null>(null)   // resultados por evaluar
const porLiberar  = ref<number | null>(null)   // resultados por liberar

const prepLinks = [
    { label: 'Configuración', route: '/admissions/config', icon: Cog6ToothIcon },
    { label: 'Cortes', route: '/admissions/enrollment-windows', icon: CalendarDaysIcon },
    { label: 'Catálogos', route: '/admissions/origin-schools', icon: RectangleStackIcon },
    { label: 'Documentos', route: '/admissions/global-required-documents', icon: DocumentTextIcon },
]

const tiles = computed<Tile[]>(() => [
    { label: 'Aspirantes registrados', value: total.value,      route: '/admissions/applicants',        cta: 'Ver aspirantes', tone: 'default' },
    { label: 'Documentos por validar', value: docs.value,       route: '/admissions/applicants',        cta: 'Validar ahora',  tone: (docs.value ?? 0) > 0 ? 'warn' : 'default' },
    { label: 'Resultados por cargar',  value: porCargar.value,  route: '/admissions/applicants/scores', cta: 'Cargar notas',   tone: 'default' },
    { label: 'Resultados por liberar', value: porLiberar.value, route: '/admissions/applicants/scores', cta: 'Liberar',        tone: 'default' },
    { label: 'Listos para admitir',    value: listos.value,     route: '/admissions/applicants/ranking', cta: 'Abrir cuadro',  tone: (listos.value ?? 0) > 0 ? 'next' : 'default' },
])

function fmt(v: number | null): string { return v === null || v === undefined ? '—' : String(v) }
function stageCount(stages: Array<{ key: string; count: number }>, key: string): number | null {
    return stages.find(s => s.key === key)?.count ?? null
}
function tileBg(t: Tone): string {
    return t === 'warn' ? 'border-amber-200 bg-amber-50' : t === 'next' ? 'border-emerald-200 bg-emerald-50' : 'border-slate-200 bg-white'
}
function tileText(t: Tone): string {
    return t === 'warn' ? 'text-amber-700' : t === 'next' ? 'text-emerald-700' : 'text-slate-800'
}
function tileCta(t: Tone): string {
    return t === 'warn' ? 'text-amber-700' : t === 'next' ? 'text-emerald-700' : 'text-blue-600'
}

async function load(): Promise<void> {
    loading.value = true
    try {
        const { data } = await api.get(API.ADMISSIONS_API.statistics.funnel(''))
        total.value        = data?.total ?? null
        listos.value       = stageCount(data?.stages ?? [], 'examen')
        porInscribir.value = stageCount(data?.stages ?? [], 'admitidos')
    } catch { /* sin permiso o sin datos: deja '—' */ }
    try {
        const { data } = await api.get(API.ADMISSIONS_API.applicants.docsToReviewCount)
        docs.value = data?.count ?? null
    } catch { /* noop */ }
    try {
        const { data } = await api.get(API.ADMISSIONS_API.applicants.scoresOverview)
        porCargar.value  = data?.pendingEvaluation ?? null
        porLiberar.value = data?.pendingRelease ?? null
    } catch { /* noop */ }
    loading.value = false
}

onMounted(load)
</script>
