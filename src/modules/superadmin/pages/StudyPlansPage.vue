<template>
    <div class="space-y-4">
        <!-- Header -->
        <div class="flex flex-wrap items-center justify-between gap-2">
            <h1 class="text-xl font-semibold text-slate-800">
                PLANES DE ESTUDIO
            </h1>

            <button
                type="button"
                class="flex items-center gap-2 px-4 py-2 text-sm
                       rounded-lg bg-blue-600 text-white
                       hover:bg-blue-700 transition"
                @click="create"
            >
                +
                Registrar plan de estudio
            </button>
        </div>

        <DataTable
            :columns="columns"
            :rows="rows"
            :loading="loading"
            :pagination="pagination"
            @change="handleChange"
        >
            <!-- Carrera -->
            <template #cell-career="{ row }">
                {{ row.career?.name ?? '—' }}
            </template>
            <!-- Tipo de periodo -->
            <template #cell-periodType="{ row }">
                {{ periodTypeLabel(row.periodType) }}
            </template>

            <!-- Estado (ciclo de vida) -->
            <template #cell-lifecycle="{ row }">
                <StudyPlanStatusBadge :status="row.status" />
            </template>

            <!-- Opciones -->
            <template #cell-opciones="{ row }">
                <div class="flex justify-center gap-2">
                    <button aria-label="Cambiar estado"
                        class="border p-1.5 rounded-md cursor-pointer hover:bg-slate-50"
                        title="Cambiar estado"
                        @click="openStatusModal(row)"
                    >
                        <!-- Heroicon Arrow Path (ciclo de vida) -->
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-4 h-4">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M16.023 9.348h4.992V4.356M3.985 19.644v-4.992h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99" />
                        </svg>
                    </button>

                    <button aria-label="Editor de curricula"
                        class="border p-1.5 rounded-md cursor-pointer"
                        title="Editor de curricula"
                        @click="openEditorCurriculum(row)"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-6">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M13.5 16.875h3.375m0 0h3.375m-3.375 0V13.5m0 3.375v3.375M6 10.5h2.25a2.25 2.25 0 0 0 2.25-2.25V6a2.25 2.25 0 0 0-2.25-2.25H6A2.25 2.25 0 0 0 3.75 6v2.25A2.25 2.25 0 0 0 6 10.5Zm0 9.75h2.25A2.25 2.25 0 0 0 10.5 18v-2.25a2.25 2.25 0 0 0-2.25-2.25H6a2.25 2.25 0 0 0-2.25 2.25V18A2.25 2.25 0 0 0 6 20.25Zm9.75-9.75H18a2.25 2.25 0 0 0 2.25-2.25V6A2.25 2.25 0 0 0 18 3.75h-2.25A2.25 2.25 0 0 0 13.5 6v2.25a2.25 2.25 0 0 0 2.25 2.25Z" />
                        </svg>
                    </button>

                    <button aria-label="Ver"
                        class="border p-1.5 rounded-md cursor-pointer"
                        title="Ver"
                        @click="show(row)"
                    >
                        <!-- Heroicon Eye -->
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke-width="1.5"
                            stroke="currentColor"
                            class="w-4 h-4"
                        >
                            <path
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                d="M2.25 12s3.75-7.5 9.75-7.5S21.75 12 21.75 12s-3.75 7.5-9.75 7.5S2.25 12 2.25 12z"
                            />
                            <path
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                            />
                        </svg>
                    </button>

                    <button aria-label="Editar"
                        class="border p-1.5 rounded-md cursor-pointer"
                        title="Editar"
                        @click="edit(row)"
                    >
                        <!-- Heroicon Pencil -->
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke-width="1.5"
                            stroke="currentColor"
                            class="w-4 h-4"
                        >
                            <path
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                d="M16.862 4.487l2.651 2.651M7.5 13.85l-.75 3.75 3.75-.75L19.513 7.138a2.121 2.121 0 00-3-3L7.5 13.85z"
                            />
                        </svg>
                    </button>

                    <button aria-label="Eliminar"
                        class="border p-1.5 rounded-md hover:bg-red-50 cursor-pointer"
                        title="Eliminar"
                        @click="remove(row)"
                    >
                        <!-- Heroicon Trash -->
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke-width="1.5"
                            stroke="currentColor"
                            class="w-4 h-4"
                        >
                            <path
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                d="M6 7.5h12m-10.5 0v10.125A1.875 1.875 0 009.375 19.5h5.25A1.875 1.875 0 0016.5 17.625V7.5M9.75 4.875A1.875 1.875 0 0111.625 3h.75A1.875 1.875 0 0114.25 4.875L15 7.5h-6l.75-2.625z"
                            />
                        </svg>
                    </button>
                </div>
            </template>
        </DataTable>

        <StudyPlanStatusModal
            v-model="statusModalOpen"
            :plan="statusTarget"
            @done="fetchData"
        />
    </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import DataTable from '@/app/components/ui/datatable/DataTable.vue'
import { useDataTableFetch } from '@/app/components/ui/datatable/useDataTableFetch'
import type { DataTableColumn } from '@/app/components/ui/datatable/types'
import { API } from '@/shared/api'
import StudyPlanStatusBadge from '@/modules/superadmin/components/StudyPlanStatusBadge.vue'
import StudyPlanStatusModal from '@/modules/superadmin/components/StudyPlanStatusModal.vue'
import type { StudyPlanType } from '@/modules/superadmin/types/study-plan.type'

const router = useRouter()

const columns: DataTableColumn<StudyPlanType>[] = [
    { key: 'id', label: '#', field: 'id', sortable: true },
    { key: 'officialCode', label: 'CLAVE OFICIAL', field: 'officialCode', sortable: true },
    { key: 'career', label: 'CARRERA' },
    { key: 'periodType', label: 'TIPO DE PERIODO' },
    { key: 'periods', label: 'PERIODOS', field: 'periods' },
    { key: 'startYear', label: 'AÑO INICIO', field:'startYear',  sortable: true },
    { key: 'lifecycle', label: 'ESTADO' },
    { key: 'opciones', label: 'OPCIONES' },
]

const statusModalOpen = ref(false)
const statusTarget    = ref<StudyPlanType | null>(null)

const {
    rows,
    loading,
    pagination,
    handleChange,
    fetchData,
} = useDataTableFetch<StudyPlanType>({
    endpoint: API.SUPERADMIN_API.studyPlans.list,
})

fetchData()

function periodTypeLabel(value: string): string {
    switch (value) {
        case 'semester':
            return 'SEMESTRAL'
        case 'quarter':
            return 'CUATRIMESTRAL'
        case 'trimester':
            return 'TRIMESTRAL'
        default:
            return value
    }
}

function create() {
    router.push({ name: 'superadmin.studyplans.create' })
}

function show(row: StudyPlanType) {
    console.log("show", row)
    router.push({ name: 'superadmin.studyplans.show', params: { id: row.id } })
}

function edit(row: StudyPlanType) {
    console.log("edit", row)
    router.push({ name: 'superadmin.studyplans.edit', params: { id: row.id } })
}

function openStatusModal(row: StudyPlanType) {
    statusTarget.value    = row
    statusModalOpen.value = true
}

function remove(row: StudyPlanType) {
    router.push({ name: 'superadmin.studyplans.delete', params: { id: row.id } })
}

function openEditorCurriculum(row: StudyPlanType) {
    console.log("openEditorCurriculum", row)
    router.push({ name: 'superadmin.studyplans.editor', params: { id: row.id } })
}

</script>
