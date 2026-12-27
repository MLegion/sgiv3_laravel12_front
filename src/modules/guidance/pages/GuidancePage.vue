<template>
    <div class="space-y-6 max-w-5xl">
        <FormPageHeader
            title="Centro de Ayuda"
            subtitle="Pasos y ayuda contextual según tu rol y la etapa del periodo."
        />

        <!-- Héroe "Dónde vas": etapa de arranque + siguiente acción. Misma fuente
             que la barra/tarjeta del Inicio (checklist del setup), así los números
             coinciden. Solo COLLEGE_ADMIN; los demás ven únicamente sus etapas. -->
        <section
            v-if="!loading && setupApplies"
            class="rounded-xl border border-[var(--app-accent-border)] bg-[var(--app-accent-soft)] p-5"
        >
            <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div class="min-w-0">
                    <p class="text-xs font-semibold text-[var(--app-accent-hover)]">Puesta en marcha</p>
                    <h2 class="mt-0.5 text-lg font-bold text-slate-800">
                        <template v-if="setup!.next">Continúa con: {{ setup!.next.title }}</template>
                        <template v-else>Configuración casi lista</template>
                    </h2>
                    <p class="mt-0.5 text-sm text-slate-600">
                        {{ setup!.done }} de {{ setup!.total }} pasos completados ({{ setupPct }}%)
                    </p>
                </div>
                <router-link
                    v-if="setup!.next?.route"
                    :to="setup!.next.route"
                    class="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[var(--app-accent)] px-4 py-2.5 text-sm font-semibold text-[var(--app-accent-contrast)] hover:bg-[var(--app-accent-hover)]"
                >
                    Continuar
                    <ArrowRightIcon class="h-4 w-4" />
                </router-link>
            </div>
            <div
                class="mt-4 h-2 w-full overflow-hidden rounded-full bg-white/70"
                role="progressbar" :aria-valuenow="setupPct" aria-valuemin="0" aria-valuemax="100"
                :aria-label="`Avance de puesta en marcha: ${setupPct}%`"
            >
                <div class="h-full rounded-full bg-[var(--app-accent)] transition-all" :style="{ width: setupPct + '%' }"></div>
            </div>
        </section>

        <div v-if="loading" class="relative min-h-[200px]">
            <LoadingOverlay />
        </div>

        <div v-else-if="stages.length === 0" class="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No hay ayuda disponible por ahora para tu rol.
        </div>

        <template v-else>
            <section
                v-for="stage in stages"
                :key="stage.stage"
                class="rounded-xl border bg-white"
                :class="stage.current ? 'border-[var(--app-accent-border)] ring-1 ring-[var(--app-accent-soft-2)]' : 'border-slate-200'"
            >
                <header class="flex items-center justify-between border-b border-slate-100 px-5 py-3">
                    <h2 class="text-base font-bold text-slate-800">
                        {{ stage.stageLabel }}
                    </h2>
                    <span
                        v-if="stage.current"
                        class="rounded-full bg-[var(--app-accent-soft-2)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--app-accent-hover)]"
                    >
                        Etapa actual
                    </span>
                </header>

                <div class="space-y-5 p-5">
                    <div v-for="group in stage.groups" :key="group.key">
                        <p class="mb-2 text-xs font-semibold text-slate-500">
                            {{ group.label }}
                            <span class="ml-1 font-normal text-slate-400">
                                {{ doneCount(group) }}/{{ group.entries.length }}
                            </span>
                        </p>

                        <ul class="space-y-2">
                            <li
                                v-for="entry in group.entries"
                                :key="entry.id"
                                class="flex items-start gap-3 rounded-lg border p-3"
                                :class="entry.id === nextId ? 'border-[var(--app-accent-ring)] bg-[var(--app-accent-soft)]' : 'border-slate-100 hover:border-slate-200'"
                            >
                                <!-- Indicador de estado (solo accionables) -->
                                <span class="mt-0.5 shrink-0">
                                    <CheckCircleIcon
                                        v-if="entry.state === 'done'"
                                        class="h-5 w-5 text-emerald-500"
                                    />
                                    <ClockIcon
                                        v-else-if="entry.state === 'pending'"
                                        class="h-5 w-5 text-amber-500"
                                    />
                                    <InformationCircleIcon
                                        v-else
                                        class="h-5 w-5 text-slate-300"
                                    />
                                </span>

                                <div class="min-w-0 flex-1">
                                    <div class="flex flex-wrap items-center gap-2">
                                        <p class="text-sm font-semibold text-slate-800">{{ entry.title }}</p>
                                        <span
                                            v-if="entry.optional"
                                            class="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-500"
                                        >
                                            Opcional
                                        </span>
                                        <span
                                            v-if="entry.state"
                                            class="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase"
                                            :class="entry.state === 'done'
                                                ? 'bg-emerald-100 text-emerald-700'
                                                : 'bg-amber-100 text-amber-700'"
                                        >
                                            {{ entry.state === 'done' ? 'Hecho' : 'Pendiente' }}
                                        </span>
                                        <span
                                            v-if="entry.id === nextId"
                                            class="rounded-full bg-[var(--app-accent)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--app-accent-contrast)]"
                                        >
                                            Siguiente
                                        </span>
                                    </div>
                                    <p class="mt-0.5 text-sm text-slate-500">{{ entry.instructions }}</p>

                                    <p
                                        v-if="entry.alert"
                                        class="mt-2 flex items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800"
                                    >
                                        <ExclamationTriangleIcon class="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                        <span>{{ entry.alert }}</span>
                                    </p>

                                    <!-- Acciones de la fila: compactas. Los pasos viven en su propio
                                         panel (drawer), no inline, para no saturar la lista. -->
                                    <div class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
                                        <button
                                            v-if="entry.steps?.length"
                                            type="button"
                                            class="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--app-accent)] hover:text-[var(--app-accent-strong)]"
                                            @click="openDetail(entry)"
                                        >
                                            <BookOpenIcon class="h-4 w-4" />
                                            Ver guía paso a paso
                                        </button>
                                        <router-link
                                            v-if="entry.actionRoute"
                                            :to="entry.actionRoute"
                                            class="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-700"
                                        >
                                            {{ entry.state === 'done' ? 'Revisar' : 'Ir a hacerlo' }}
                                            <ArrowRightIcon class="h-3.5 w-3.5" />
                                        </router-link>
                                        <a
                                            v-if="entry.docUrl"
                                            :href="entry.docUrl"
                                            target="_blank"
                                            rel="noopener"
                                            class="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-700"
                                        >
                                            Ver manual
                                            <ArrowTopRightOnSquareIcon class="h-3.5 w-3.5" />
                                        </a>
                                        <button
                                            v-if="entry.importEndpoint"
                                            type="button"
                                            class="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-700"
                                            @click="openImport(entry)"
                                        >
                                            <ArrowUpTrayIcon class="h-3.5 w-3.5" />
                                            Importar CSV
                                        </button>
                                    </div>
                                </div>
                            </li>
                        </ul>
                    </div>
                </div>
            </section>
        </template>

        <!-- Carga masiva por CSV del paso seleccionado -->
        <BaseModal v-model="importOpen" :title="`Importar: ${importEntry?.title ?? ''}`" size="lg" persistent>
            <div v-if="importEntry" class="space-y-4 text-sm">
                <p class="text-slate-600">
                    Sube un archivo <strong>CSV</strong> con una fila por registro. La primera fila debe ser el
                    encabezado con los nombres de columna indicados abajo. Reimportar es seguro: los registros que ya
                    existan no se duplican.
                </p>

                <div class="rounded-lg border border-slate-200">
                    <table class="w-full text-left text-xs">
                        <caption class="sr-only">Columnas esperadas del CSV</caption>
                        <thead class="bg-slate-50 text-slate-500">
                            <tr>
                                <th scope="col" class="px-3 py-2 font-semibold">Columna</th>
                                <th scope="col" class="px-3 py-2 font-semibold">¿Obligatoria?</th>
                                <th scope="col" class="px-3 py-2 font-semibold">Ejemplo</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100">
                            <tr v-for="c in importEntry.importColumns" :key="c.name">
                                <td class="px-3 py-1.5 align-top">
                                    <span class="font-mono text-slate-700">{{ c.name }}</span>
                                    <span v-if="c.hint" class="mt-0.5 block text-[11px] font-normal text-slate-400">{{ c.hint }}</span>
                                </td>
                                <td class="px-3 py-1.5 align-top">
                                    <span :class="c.required ? 'text-amber-700' : 'text-slate-400'">
                                        {{ c.required ? 'Sí' : 'Opcional' }}
                                    </span>
                                </td>
                                <td class="px-3 py-1.5 align-top text-slate-500">{{ c.example }}</td>
                            </tr>
                        </tbody>
                    </table>
                </div>

                <div class="flex flex-wrap items-center gap-3">
                    <button
                        type="button"
                        class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                        @click="downloadTemplate(importEntry)"
                    >
                        <ArrowDownTrayIcon class="h-4 w-4" />
                        Descargar plantilla
                    </button>
                    <input
                        ref="fileInput"
                        type="file"
                        accept=".csv,text/csv"
                        class="block text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-[var(--app-accent-soft)] file:px-3 file:py-2 file:text-xs file:font-semibold file:text-[var(--app-accent-hover)]"
                        @change="onFile"
                    />
                </div>

                <!-- Resumen del resultado -->
                <div v-if="importResult" class="rounded-lg border p-3"
                    :class="importResult.applied ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'">
                    <p class="font-semibold"
                        :class="importResult.applied ? 'text-emerald-800' : 'text-amber-800'">
                        {{ importResult.created }} creados · {{ importResult.updated }} ya existían ·
                        {{ importResult.errors.length }} con error (de {{ importResult.total }})
                    </p>
                    <ul v-if="importResult.errors.length" class="mt-2 max-h-40 space-y-1 overflow-auto text-xs text-amber-800">
                        <li v-for="(err, i) in importResult.errors" :key="i">
                            Fila {{ err.row }}: {{ err.reason }}
                        </li>
                    </ul>
                </div>
            </div>

            <template #footer>
                <button
                    type="button"
                    class="rounded-lg px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
                    @click="closeImport"
                >
                    Cerrar
                </button>
                <button
                    type="button"
                    :disabled="!importFile || importing"
                    class="inline-flex items-center gap-1.5 rounded-lg bg-[var(--app-accent)] px-4 py-2 text-sm font-semibold text-[var(--app-accent-contrast)] hover:bg-[var(--app-accent-hover)] disabled:cursor-not-allowed disabled:opacity-50"
                    @click="submitImport"
                >
                    {{ importing ? 'Importando…' : 'Importar' }}
                </button>
            </template>
        </BaseModal>

        <!-- Espacio dedicado para los pasos de UNA entrada: panel lateral.
             Mantiene la lista limpia (los pasos no se mezclan con otras opciones). -->
        <BaseDrawer
            v-model="detailOpen"
            :title="detailEntry?.title"
            :subtitle="detailEntry ? `${detailEntry.stageLabel} · Guía paso a paso` : undefined"
            size="2xl"
        >
            <div v-if="detailEntry" class="space-y-6">
                <p class="text-sm text-slate-600">{{ detailEntry.instructions }}</p>

                <p
                    v-if="detailEntry.alert"
                    class="flex items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800"
                >
                    <ExclamationTriangleIcon class="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{{ detailEntry.alert }}</span>
                </p>

                <ol class="space-y-7">
                    <li
                        v-for="(s, i) in detailEntry.steps"
                        :key="i"
                        class="relative flex gap-4"
                    >
                        <!-- Secuencia numerada (los pasos SON una secuencia) -->
                        <div class="flex flex-col items-center">
                            <span
                                class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--app-accent)] text-sm font-bold text-[var(--app-accent-contrast)]"
                                aria-hidden="true"
                            >
                                {{ i + 1 }}
                            </span>
                            <span
                                v-if="i < detailEntry.steps.length - 1"
                                class="mt-1 w-px flex-1 bg-[var(--app-accent-soft-2)]"
                                aria-hidden="true"
                            ></span>
                        </div>
                        <div class="min-w-0 flex-1 pb-1">
                            <p class="text-sm leading-relaxed text-slate-700">{{ s.text }}</p>
                            <figure v-if="s.image" class="mt-3">
                                <img
                                    :src="s.image"
                                    :alt="s.caption || `Paso ${i + 1}: ${s.text}`"
                                    loading="lazy"
                                    class="w-full rounded-lg border border-slate-200 shadow-sm"
                                    @error="onImgError"
                                />
                                <figcaption v-if="s.caption" class="mt-1.5 text-xs text-slate-400">
                                    {{ s.caption }}
                                </figcaption>
                            </figure>
                        </div>
                    </li>
                </ol>
            </div>

            <template #footer>
                <router-link
                    v-if="detailEntry?.actionRoute"
                    :to="detailEntry.actionRoute"
                    class="inline-flex items-center gap-1.5 rounded-lg bg-[var(--app-accent)] px-4 py-2 text-sm font-semibold text-[var(--app-accent-contrast)] hover:bg-[var(--app-accent-hover)]"
                    @click="detailOpen = false"
                >
                    {{ detailEntry.state === 'done' ? 'Revisar en el sistema' : 'Ir a hacerlo' }}
                    <ArrowRightIcon class="h-4 w-4" />
                </router-link>
                <a
                    v-if="detailEntry?.docUrl"
                    :href="detailEntry.docUrl"
                    target="_blank"
                    rel="noopener"
                    class="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
                >
                    Ver manual
                    <ArrowTopRightOnSquareIcon class="h-4 w-4" />
                </a>
            </template>
        </BaseDrawer>
    </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
    ArrowDownTrayIcon,
    ArrowRightIcon,
    ArrowTopRightOnSquareIcon,
    ArrowUpTrayIcon,
    BookOpenIcon,
    CheckCircleIcon,
    ClockIcon,
    ExclamationTriangleIcon,
    InformationCircleIcon,
} from '@heroicons/vue/24/outline'
import { useToast } from '@/app/composables/useToast'
import FormPageHeader from '@/app/components/ui/FormPageHeader.vue'
import LoadingOverlay from '@/app/components/ui/LoadingOverlay.vue'
import BaseModal from '@/app/components/ui/modal/BaseModal.vue'
import BaseDrawer from '@/app/components/ui/modal/BaseDrawer.vue'
import { useSetupChecklist } from '@/modules/college/composables/useSetupChecklist'
import { fetchGuidance, importStepCsv } from '../services/guidance.service'
import type { GuidanceEntry, GuidanceGroup, GuidanceImportResult, GuidanceStage } from '../types/guidance.type'

const toast = useToast()
const loading = ref(true)
const stages = ref<GuidanceStage[]>([])

// --- Guía paso a paso en su panel dedicado (drawer) ---
const detailOpen = ref(false)
const detailEntry = ref<GuidanceEntry | null>(null)
function openDetail(entry: GuidanceEntry): void {
    detailEntry.value = entry
    detailOpen.value = true
}
/** Oculta la imagen (y su pie) si la captura aún no existe, sin romper el layout. */
function onImgError(e: Event): void {
    const fig = (e.target as HTMLElement).closest('figure')
    if (fig) fig.style.display = 'none'
}

// --- Carga masiva por CSV de un paso ---
const importOpen = ref(false)
const importEntry = ref<GuidanceEntry | null>(null)
const importFile = ref<File | null>(null)
const importing = ref(false)
const importResult = ref<GuidanceImportResult | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)

function openImport(entry: GuidanceEntry): void {
    importEntry.value = entry
    importFile.value = null
    importResult.value = null
    importOpen.value = true
}

function closeImport(): void {
    importOpen.value = false
}

function onFile(e: Event): void {
    const input = e.target as HTMLInputElement
    importFile.value = input.files?.[0] ?? null
    importResult.value = null
}

/** Genera y descarga una plantilla CSV (encabezado + una fila de ejemplo). */
function downloadTemplate(entry: GuidanceEntry): void {
    const cols = entry.importColumns
    const header = cols.map((c) => c.name).join(',')
    const example = cols.map((c) => csvCell(c.example)).join(',')
    const blob = new Blob([`${header}\n${example}\n`], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `plantilla-${entry.id.replace(/\./g, '-')}.csv`
    a.click()
    URL.revokeObjectURL(url)
}

/** Escapa una celda CSV (comillas/comas/saltos). */
function csvCell(value: string): string {
    return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

async function submitImport(): Promise<void> {
    if (!importEntry.value?.importEndpoint || !importFile.value) return
    importing.value = true
    importResult.value = null
    try {
        importResult.value = await importStepCsv(importEntry.value.importEndpoint, importFile.value)
        if ((importResult.value.created ?? 0) > 0) {
            // Refresca estados "hecho/pendiente" de la guía y el checklist de cabecera.
            await Promise.all([load(), loadSetup(true)])
            if (fileInput.value) fileInput.value.value = ''
            importFile.value = null
        }
    } catch (e: any) {
        importResult.value = {
            total: 0,
            applied: false,
            created: 0,
            updated: 0,
            errors: [{ row: 0, reason: e?.response?.data?.message ?? 'No se pudo procesar el archivo.' }],
        }
    } finally {
        importing.value = false
    }
}

function doneCount(group: GuidanceGroup): number {
    return group.entries.filter((e) => e.state === 'done').length
}

/** Entradas accionables (con estado) en orden, para resaltar el "siguiente".
 *  Los pasos opcionales (migración) se excluyen: no son parte del arranque. */
const actionEntries = computed<GuidanceEntry[]>(() =>
    stages.value.flatMap((s) => s.groups.flatMap((g) => g.entries)).filter((e) => e.state !== null && !e.optional),
)
/** Id del primer paso pendiente (el "siguiente" a resaltar en las etapas). */
const nextId = computed(() => actionEntries.value.find((e) => e.state === 'pending')?.id ?? null)

// Progreso de cabecera = checklist de puesta en marcha (MISMA fuente que la
// barra superior y la tarjeta del Inicio) para no mostrar números que compitan.
const { data: setup, load: loadSetup } = useSetupChecklist()
const setupApplies = computed(() => !!setup.value?.applies && (setup.value?.total ?? 0) > 0)
const setupPct = computed(() =>
    setup.value && setup.value.total > 0 ? Math.round((setup.value.done / setup.value.total) * 100) : 0,
)

async function load(): Promise<void> {
    loading.value = true
    try {
        const data = await fetchGuidance()
        stages.value = Array.isArray(data?.stages) ? data.stages : []
    } catch (e: any) {
        toast.error(e?.response?.data?.message ?? 'No se pudo cargar la ayuda.')
        stages.value = []
    } finally {
        loading.value = false
    }
}

onMounted(() => {
    load()
    loadSetup(true)
})
</script>
