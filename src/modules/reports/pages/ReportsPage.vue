<template>
    <div class="space-y-4">
        <div class="flex flex-wrap gap-2 items-center justify-between">
            <h1 class="text-xl font-semibold text-slate-800 uppercase">Reportes</h1>
            <button
                type="button"
                class="flex items-center gap-2 px-4 py-2 text-sm rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60"
                :disabled="creating"
                @click="createReport"
            >
                <PlusIcon class="w-4 h-4" />
                NUEVO REPORTE
            </button>
        </div>

        <!-- Filtros: tipo + módulo/proceso -->
        <div class="flex flex-wrap items-center gap-3">
            <div class="flex flex-wrap items-center gap-1" role="group" aria-label="Filtrar por tipo">
                <span class="text-[11px] font-semibold uppercase text-slate-400 mr-1">Tipo:</span>
                <button v-for="opt in typeFilters" :key="opt.value" type="button"
                    class="px-3 py-1.5 text-xs font-semibold rounded-full border transition"
                    :class="typeFilter === opt.value
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'"
                    @click="setTypeFilter(opt.value)">
                    {{ opt.label }}
                </button>
            </div>
            <div class="flex items-center gap-1">
                <label for="rpt-module-filter" class="text-[11px] font-semibold uppercase text-slate-400 mr-1">Módulo:</label>
                <select id="rpt-module-filter" v-model="moduleFilter" @change="setModuleFilter"
                    class="px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white text-slate-700 focus:ring-2 focus:ring-blue-500 outline-none">
                    <option value="">Todos</option>
                    <option v-for="m in REPORT_MODULES" :key="m.value" :value="m.value">{{ m.label }}</option>
                </select>
            </div>
        </div>

        <DataTable
            :columns="columns"
            :rows="rows"
            :loading="loading"
            :pagination="pagination"
            :initial-search="initialSearch"
            :sort-by="initialSortBy"
            :sort-direction="initialSortDirection"
            @change="handleChange"
        >
            <template #cell-thumb="{ row }">
                <ReportThumbnail :report-id="row.id" :enabled="row.templateFormat === 'nofr'" />
            </template>

            <template #cell-module="{ row }">
                <span class="px-2 py-1 text-xs font-medium rounded-full bg-sky-100 text-sky-700">
                    {{ reportModuleLabel(row.module) }}
                </span>
            </template>

            <template #cell-is_template="{ row }">
                <span v-if="row.isLayout" class="px-2 py-1 text-xs font-semibold rounded-full bg-amber-100 text-amber-700">
                    PLANTILLA
                </span>
                <span v-else class="px-2 py-1 text-xs font-semibold rounded-full bg-slate-100 text-slate-600">
                    REPORTE
                </span>
            </template>

            <template #cell-status="{ row }">
                <span class="px-2 py-1 text-xs font-semibold rounded-full"
                    :class="row.status ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'">
                    {{ row.status ? 'ACTIVO' : 'INACTIVO' }}
                </span>
            </template>

            <template #cell-opciones="{ row }">
                <div class="flex items-center justify-center gap-2">
                    <button aria-label="Ver" type="button" class="border p-1.5 rounded-md text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition" title="Ver reporte"
                        @click="previewReportId = row.id">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-4 h-4"><path stroke-linecap="round" stroke-linejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" /><path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                    </button>
                    <button v-if="hasTemplateBuilder(row.code)" aria-label="Afinar plantilla" type="button" class="border p-1.5 rounded-md text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition" title="Afinar plantilla"
                        @click="router.push({ name: 'reports.reports.tune', params: { id: row.id } })">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-4 h-4"><path stroke-linecap="round" stroke-linejoin="round" d="M10.5 6h9.75M10.5 6a1.5 1.5 0 11-3 0m3 0a1.5 1.5 0 10-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-3.75 0H7.5m9-6h3.75m-3.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-9.75 0h9.75" /></svg>
                    </button>
                    <button aria-label="Editar" type="button" class="border p-1.5 rounded-md text-slate-500 hover:text-amber-600 hover:bg-amber-50 transition" title="Editar"
                        @click="router.push({ name: 'reports.reports.edit', params: { id: row.id } })">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-4 h-4"><path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l2.651 2.651M7.5 13.85l-.75 3.75 3.75-.75L19.513 7.138a2.121 2.121 0 00-3-3L7.5 13.85z" /></svg>
                    </button>
                    <button aria-label="Duplicar" type="button" class="border p-1.5 rounded-md text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 transition disabled:opacity-40" title="Duplicar (copia plantilla, DAOs y firmantes)"
                        :disabled="duplicatingId === row.id" @click="duplicateReport(row)">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-4 h-4"><path stroke-linecap="round" stroke-linejoin="round" d="M15.75 17.25v3.375c0 .621-.504 1.125-1.125 1.125h-9.75a1.125 1.125 0 01-1.125-1.125V7.875c0-.621.504-1.125 1.125-1.125H6.75a9.06 9.06 0 011.5.124m7.5 10.376h3.375c.621 0 1.125-.504 1.125-1.125V11.25c0-4.46-3.243-8.161-7.5-8.876a9.06 9.06 0 00-1.5-.124H9.375c-.621 0-1.125.504-1.125 1.125v3.5m7.5 10.375H9.375a1.125 1.125 0 01-1.125-1.125v-9.25m12 6.625v-1.875a3.375 3.375 0 00-3.375-3.375h-1.5a1.125 1.125 0 01-1.125-1.125v-1.5a3.375 3.375 0 00-3.375-3.375H9.75" /></svg>
                    </button>
                    <button aria-label="Eliminar" type="button" class="border p-1.5 rounded-md text-slate-500 hover:text-red-600 hover:bg-red-50 transition" title="Eliminar"
                        @click="router.push({ name: 'reports.reports.delete', params: { id: row.id } })">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-4 h-4"><path stroke-linecap="round" stroke-linejoin="round" d="M6 7.5h12m-10.5 0v10.125A1.875 1.875 0 009.375 19.5h5.25A1.875 1.875 0 0016.5 17.625V7.5M9.75 4.875A1.875 1.875 0 0111.625 3h.75A1.875 1.875 0 0114.25 4.875L15 7.5h-6l.75-2.625z" /></svg>
                    </button>
                </div>
            </template>
        </DataTable>

        <!-- Modal: pedir parámetros y renderizar el reporte en PDF -->
        <ReportPreviewModal :report-id="previewReportId" @close="previewReportId = null" />
    </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { PlusIcon } from '@heroicons/vue/24/outline'
import { REPORT_MODULES, reportModuleLabel } from '@/modules/reports/constants/reportModules'
import DataTable from '@/app/components/ui/datatable/DataTable.vue'
import ReportPreviewModal from '@/modules/reports/components/ReportPreviewModal.vue'
import ReportThumbnail from '@/modules/reports/components/ReportThumbnail.vue'
import { hasTemplateBuilder } from '@/modules/reports/templateBuilders'
import { useDataTableFetch } from '@/app/components/ui/datatable/useDataTableFetch'
import type { DataTableColumn } from '@/app/components/ui/datatable/types'
import { API } from '@/shared/api'
import { api } from '@/shared/services/api'
import { useConfirm } from '@/app/composables/useConfirm'
import { useToast } from '@/app/composables/useToast'
import type { Report } from '@/modules/reports/types/report.type'

const router  = useRouter()
const creating = ref(false)
const duplicatingId = ref<number | string | null>(null)

/* ── Ver reporte: modal que pide parámetros y renderiza el PDF ── */
const previewReportId = ref<number | string | null>(null)

/* ── Duplicar: copia plantilla + DAOs + firmantes; abre el clon para ajustar el DAO ── */
async function duplicateReport(row: Report) {
    const ok = await useConfirm().confirm({
        title: 'Duplicar reporte',
        message: `Se creará una copia de "${row.name}" (plantilla, DAOs y firmantes) inactiva. Luego solo ajustas el DAO y la activas. ¿Continuar?`,
        confirmText: 'Duplicar',
    })
    if (!ok) return
    duplicatingId.value = row.id
    try {
        const res = await api.post(API.REPORTS_API.reports.duplicate(row.id))
        useToast().success('Reporte duplicado. Ajusta el DAO y actívalo.')
        router.push({ name: 'reports.reports.edit', params: { id: res.data.id } })
    } catch (e: any) {
        useToast().error(e?.response?.data?.message ?? 'No se pudo duplicar el reporte.')
    } finally {
        duplicatingId.value = null
    }
}

async function createReport() {
    creating.value = true
    try {
        const res = await api.post(API.REPORTS_API.reports.create, {
            name:   'Reporte sin título',
            status: false,
        })
        router.push({ name: 'reports.reports.edit', params: { id: res.data.id } })
    } finally {
        creating.value = false
    }
}

const columns: DataTableColumn<Report>[] = [
    { key: 'id',          label: '#',       field: 'id',          sortable: true },
    { key: 'thumb',       label: '' },
    { key: 'name',        label: 'NOMBRE',  field: 'name',        sortable: true, searchable: true },
    { key: 'code',        label: 'CÓDIGO',  field: 'code',        searchable: true },
    { key: 'module',      label: 'MÓDULO' },
    { key: 'is_template', label: 'TIPO' },
    { key: 'status',      label: 'ESTADO' },
    { key: 'opciones',    label: 'OPCIONES' },
]

/* ── Filtro por tipo (reporte / plantilla / layout) ── */
type ReportType = 'all' | 'report' | 'layout'
const typeFilters: { value: ReportType; label: string }[] = [
    { value: 'all',    label: 'Todos' },
    { value: 'report', label: 'Reportes' },
    { value: 'layout', label: 'Plantillas' },
]
/* Persistencia de los filtros (Tipo + Módulo) en localStorage → sobreviven al refresh. */
const FILTERS_KEY = 'reports.reports.filters'
const storedFilters = (() => {
    try { return JSON.parse(localStorage.getItem(FILTERS_KEY) || '{}') } catch { return {} }
})()
const typeFilter = ref<ReportType>(
    (['all', 'report', 'layout'] as const).includes(storedFilters.type) ? storedFilters.type : 'all',
)
/* ── Filtro por módulo/proceso ── */
const moduleFilter = ref<string>(typeof storedFilters.module === 'string' ? storedFilters.module : '')
function persistFilters() {
    try { localStorage.setItem(FILTERS_KEY, JSON.stringify({ type: typeFilter.value, module: moduleFilter.value })) } catch { /* ignore */ }
}
const extraSearch = computed<Record<string, any>>(() => {
    const s: Record<string, any> = {}
    if (typeFilter.value === 'report') s.is_layout = '0'
    if (typeFilter.value === 'layout') s.is_layout = '1'
    if (moduleFilter.value) s.module = moduleFilter.value
    return s
})
function setTypeFilter(v: ReportType) {
    typeFilter.value = v
    persistFilters()
    pagination.value.page = 1
    fetchData()
}
function setModuleFilter() {
    persistFilters()
    pagination.value.page = 1
    fetchData()
}

const {
    rows, loading, pagination, handleChange, fetchData,
    initialSearch, initialSortBy, initialSortDirection,
} = useDataTableFetch<Report>({
    endpoint: API.REPORTS_API.reports.list,
    extraSearch,
    // Conserva búsqueda / orden / página / por-página en localStorage.
    persistKey: 'reports.reports.table',
})

fetchData()
</script>
