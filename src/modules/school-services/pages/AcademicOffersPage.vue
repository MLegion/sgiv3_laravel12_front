<template>
    <div class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
            <h1 class="text-xl font-semibold text-slate-800 uppercase">Oferta Académica</h1>
            <button
                type="button"
                class="flex items-center gap-2 px-4 py-2 text-sm rounded-lg bg-blue-600 text-white hover:bg-blue-700"
                @click="openCreate"
            >
                <PlusIcon class="w-4 h-4" />
                REGISTRAR OFERTA
            </button>
        </div>

        <div class="bg-white rounded-lg shadow p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            <label class="block">
                <span class="text-[10px] font-black uppercase tracking-wider text-slate-400">Campus</span>
                <select
                    v-model.number="selectedCampusId"
                    :disabled="filterCampusLocked"
                    @change="onFilterCampusChange"
                    class="mt-1 w-full border-2 rounded-lg px-3 py-2 text-sm border-slate-200 focus:border-blue-500 outline-none disabled:bg-slate-100 disabled:text-slate-500"
                >
                    <option :value="null">TODOS</option>
                    <option v-for="c in offerCampuses" :key="c.id" :value="c.id">{{ c.name }}</option>
                </select>
            </label>
            <label class="block">
                <span class="text-[10px] font-black uppercase tracking-wider text-slate-400">Tipo de modalidad</span>
                <select
                    v-model.number="selectedModalityTypeId"
                    :disabled="filterTypeLocked || selectedCampusId == null"
                    @change="onFilterChange"
                    class="mt-1 w-full border-2 rounded-lg px-3 py-2 text-sm border-slate-200 focus:border-blue-500 outline-none disabled:bg-slate-100 disabled:text-slate-500"
                >
                    <option :value="null">TODOS</option>
                    <option v-for="t in filterTypes" :key="t.id" :value="t.id">{{ t.name }}</option>
                </select>
            </label>
        </div>

        <div v-if="!bothFiltersSelected" class="bg-white border rounded-xl p-8 text-center text-sm text-slate-400 italic">
            Selecciona un campus y un tipo de modalidad para ver las ofertas.
        </div>

        <DataTable
            v-else
            :columns="columns"
            :rows="rows"
            :loading="loading"
            :pagination="pagination"
            @change="handleChange"
        >
            <template #cell-career="{ row }">
                {{ row.career?.name ?? '-' }}
            </template>

            <template #cell-modality="{ row }">
                {{ row.modality?.modalityType?.name ?? '-' }}
            </template>

            <template #cell-campus="{ row }">
                {{ row.modality?.campus?.name ?? '-' }}
            </template>

            <template #cell-study_plans_count="{ row }">
                <span class="inline-flex items-center justify-center min-w-[2rem] px-2 py-1 text-xs font-bold rounded-full"
                    :class="(row.studyPlansCount ?? 0) > 0 ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-500'">
                    {{ row.studyPlansCount ?? 0 }}
                </span>
            </template>

            <template #cell-status="{ row }">
                <span class="px-2 py-1 text-xs font-semibold rounded-full" :class="row.status === 1 ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-600'">
                    {{ row.status === 1 ? 'ACTIVA' : 'INACTIVA' }}
                </span>
            </template>

            <template #cell-opciones="{ row }">
                <div class="flex items-center justify-center gap-2">
                    <button type="button" class="border p-1.5 rounded-md text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition cursor-pointer" title="Ver" aria-label="Ver oferta académica"
                        @click="router.push({ name: 'school-services.academic-offers.show', params: { id: row.id } })">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-4 h-4"><path stroke-linecap="round" stroke-linejoin="round" d="M2.25 12s3.75-7.5 9.75-7.5S21.75 12 21.75 12s-3.75 7.5-9.75 7.5S2.25 12 2.25 12z" /><path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                    </button>
                    <button type="button" class="border p-1.5 rounded-md text-slate-500 hover:text-amber-600 hover:bg-amber-50 transition cursor-pointer" title="Editar" aria-label="Editar oferta académica"
                        @click="openEdit(row)">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-4 h-4"><path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l2.651 2.651M7.5 13.85l-.75 3.75 3.75-.75L19.513 7.138a2.121 2.121 0 00-3-3L7.5 13.85z" /></svg>
                    </button>
                    <button type="button" class="border p-1.5 rounded-md text-slate-500 hover:text-red-600 hover:bg-red-50 transition cursor-pointer" title="Eliminar" aria-label="Eliminar oferta académica"
                        @click="confirmDelete(row)">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-4 h-4"><path stroke-linecap="round" stroke-linejoin="round" d="M6 7.5h12m-10.5 0v10.125A1.875 1.875 0 009.375 19.5h5.25A1.875 1.875 0 0016.5 17.625V7.5M9.75 4.875A1.875 1.875 0 0111.625 3h.75A1.875 1.875 0 0114.25 4.875L15 7.5h-6l.75-2.625z" /></svg>
                    </button>
                </div>
            </template>
        </DataTable>

        <BaseModal
            v-model="modalOpen"
            :title="editing ? 'Editar Oferta Académica' : 'Registrar Oferta Académica'"
            size="lg"
            persistent
        >
            <div class="space-y-6">
                <!-- ALTA: carrera + modalidad seleccionables -->
                <template v-if="!editing">
                    <!-- Campus → Modalidad (filtrada por campus). Si solo hay una
                         opción, queda preseleccionada y en solo-lectura. -->
                    <div>
                        <label for="offer-campus" class="block text-xs font-semibold text-slate-600 uppercase mb-1">CAMPUS</label>
                        <select
                            id="offer-campus"
                            v-model.number="offerCampusId"
                            :disabled="campusLocked"
                            class="w-full border rounded-lg px-3 py-2 text-sm disabled:bg-slate-100 disabled:text-slate-500"
                            @change="onOfferCampusChange"
                        >
                            <option :value="null" disabled>Selecciona un campus…</option>
                            <option v-for="c in offerCampuses" :key="c.id" :value="c.id">{{ c.name }}</option>
                        </select>
                    </div>

                    <div>
                        <label for="offer-modality" class="block text-xs font-semibold text-slate-600 uppercase mb-1">MODALIDAD</label>
                        <select
                            id="offer-modality"
                            v-model.number="form.modalityId"
                            :disabled="modalityLocked || offerCampusId == null"
                            class="w-full border rounded-lg px-3 py-2 text-sm disabled:bg-slate-100 disabled:text-slate-500"
                        >
                            <option :value="null" disabled>Selecciona una modalidad…</option>
                            <option v-for="m in modalitiesForCampus" :key="m.id" :value="m.id">
                                {{ m.modalityType?.name ?? `Modalidad #${m.id}` }}
                            </option>
                        </select>
                        <p v-if="offerCampusId != null && modalitiesForCampus.length === 0" class="text-xs text-amber-600 mt-1">
                            Este campus no tiene modalidades. Configúralas primero.
                        </p>
                    </div>

                    <FormRemoteSelect
                        :key="`career-${createKey}`"
                        label="CARRERA"
                        v-model="form.careerId"
                        :endpoint="API.SUPERADMIN_API?.careers?.list ?? ''"
                        :endpoint-by-id="API.SUPERADMIN_API?.careers?.byId ?? ''"
                        item-label="name"
                        item-value="id"
                        required
                    />
                </template>

                <!-- EDICIÓN: solo el estado; modalidad y carrera de solo lectura -->
                <template v-else>
                    <div class="p-4 bg-slate-50 border border-dashed rounded-lg space-y-2 text-sm text-slate-600">
                        <p><strong>Modalidad:</strong> {{ editing.modality?.modalityType?.name ?? `#${form.modalityId}` }}</p>
                        <p><strong>Carrera:</strong> {{ editing.career?.name ?? `#${form.careerId}` }}</p>
                        <p class="text-xs text-slate-400 italic">* La modalidad y carrera no se pueden modificar.</p>
                    </div>

                    <div>
                        <label for="academic-offer-status" class="block text-xs font-semibold text-slate-600 uppercase mb-1">ESTADO</label>
                        <select id="academic-offer-status" v-model.number="form.status" class="w-full border rounded-lg px-3 py-2 text-sm">
                            <option :value="0">INACTIVA</option>
                            <option :value="1">ACTIVA</option>
                        </select>
                    </div>
                </template>

                <p v-if="formError" class="text-sm text-red-600">{{ formError }}</p>
            </div>

            <template #footer>
                <button type="button" class="px-4 py-2 text-sm border rounded-lg hover:bg-slate-50" @click="modalOpen = false">
                    CANCELAR
                </button>
                <button type="button" class="px-4 py-2 text-sm rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50" :disabled="submitting" @click="submitForm">
                    {{ submitting ? 'GUARDANDO...' : (editing ? 'ACTUALIZAR' : 'GUARDAR') }}
                </button>
            </template>
        </BaseModal>
    </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { PlusIcon } from '@heroicons/vue/24/outline'
import DataTable from '@/app/components/ui/datatable/DataTable.vue'
import { useDataTableFetch } from '@/app/components/ui/datatable/useDataTableFetch'
import type { DataTableColumn } from '@/app/components/ui/datatable/types'
import BaseModal from '@/app/components/ui/modal/BaseModal.vue'
import FormRemoteSelect from '@/app/components/ui/form/FormRemoteSelect.vue'
import { api } from '@/shared/services/api'
import { API } from '@/shared/api'
import { useToast } from '@/app/composables/useToast'
import { useConfirm } from '@/app/composables/useConfirm'
import type { AcademicOfferType } from '@/modules/school-services/types/academic-offer.type'

const router = useRouter()
const toast = useToast()
const { confirm } = useConfirm()

const columns: DataTableColumn<AcademicOfferType>[] = [
    { key: 'id',                 label: '#',                field: 'id',       sortable: true },
    { key: 'career',             label: 'CARRERA',          field: 'careerId' },
    { key: 'modality',           label: 'MODALIDAD',        field: 'modalityId' },
    { key: 'campus',             label: 'PLANTEL',          field: 'modalityId' },
    { key: 'study_plans_count',  label: 'PLANES VINCULADOS' },
    { key: 'status',             label: 'ESTADO' },
    { key: 'opciones',           label: 'OPCIONES' },
]

/* ---------- Filtros ---------- */

/* Persistencia en sessionStorage para no perder filtros al navegar a
   la vista de detalle (planes vinculados) y regresar. */
const FILTERS_KEY = 'sgiv3:academic-offers-page:filters'
function loadSavedFilters(): { campusId: number | null; modalityTypeId: number | null } {
    try {
        const raw = sessionStorage.getItem(FILTERS_KEY)
        if (!raw) return { campusId: null, modalityTypeId: null }
        const parsed = JSON.parse(raw)
        return {
            campusId:       typeof parsed?.campusId === 'number' ? parsed.campusId : null,
            modalityTypeId: typeof parsed?.modalityTypeId === 'number' ? parsed.modalityTypeId : null,
        }
    } catch {
        return { campusId: null, modalityTypeId: null }
    }
}
const saved = loadSavedFilters()
const selectedCampusId       = ref<number | null>(saved.campusId)
const selectedModalityTypeId = ref<number | null>(saved.modalityTypeId)

function persistFilters() {
    sessionStorage.setItem(FILTERS_KEY, JSON.stringify({
        campusId:       selectedCampusId.value,
        modalityTypeId: selectedModalityTypeId.value,
    }))
}

const bothFiltersSelected = computed(
    () => !!selectedCampusId.value && !!selectedModalityTypeId.value
)

const extraSearch = computed<Record<string, any>>(() => {
    const s: Record<string, any> = {}
    if (selectedCampusId.value)       s.campus_id        = selectedCampusId.value
    if (selectedModalityTypeId.value) s.modality_type_id = selectedModalityTypeId.value
    return s
})

const { rows, loading, pagination, handleChange, fetchData } = useDataTableFetch<AcademicOfferType>({
    endpoint: API.SCHOOL_SERVICES_API.academicOffers.list,
    extraSearch,
})

function onFilterChange() {
    persistFilters()
    if (!bothFiltersSelected.value) {
        rows.value = []
        pagination.value.total = 0
        return
    }
    pagination.value.page = 1
    fetchData()
}

onMounted(async () => {
    // Modalidades del colegio = fuente del filtro (campus/tipo) y del alta.
    await loadOfferModalities()
    autoSelectFilters()
    // Filtros ya resueltos (auto o guardados) → cargar ofertas.
    if (bothFiltersSelected.value) {
        fetchData()
    }
})

/* ---------- Alta / edición en modal ---------- */
const modalOpen = ref(false)
const editing = ref<AcademicOfferType | null>(null)
const submitting = ref(false)
const formError = ref<string | null>(null)
const createKey = ref(0)

const form = reactive({
    modalityId: null as number | null,
    careerId:   null as number | null,
    status:     0 as number,
})

// Modalidades del colegio (cada una = campus + tipo) para los selects en cascada
// del alta: elegir campus filtra sus modalidades; con una sola opción se preselecciona.
const offerModalities = ref<any[]>([])
const offerCampusId   = ref<number | null>(null)

const offerCampuses = computed(() => {
    const map = new Map<number, string>()
    for (const m of offerModalities.value) {
        if (m.campusId != null) map.set(m.campusId, m.campus?.name ?? `Campus #${m.campusId}`)
    }
    return Array.from(map, ([id, name]) => ({ id, name }))
})
const modalitiesForCampus = computed(() =>
    offerModalities.value.filter(m => m.campusId === offerCampusId.value)
)
const campusLocked   = computed(() => offerCampuses.value.length <= 1)
const modalityLocked = computed(() => modalitiesForCampus.value.length <= 1)

function resetForm() {
    form.modalityId = null
    form.careerId   = null
    form.status     = 0
    formError.value = null
}

/** Al cambiar de campus se recalcula la modalidad (preselecciona si hay una sola). */
function onOfferCampusChange() {
    form.modalityId = null
    syncSingleModality()
}
/** Si el campus tiene exactamente una modalidad, la fija; si no, conserva una válida. */
function syncSingleModality() {
    const list = modalitiesForCampus.value
    if (list.length === 1) {
        form.modalityId = list[0].id
    } else if (! list.some(m => m.id === form.modalityId)) {
        form.modalityId = null
    }
}

async function loadOfferModalities() {
    try {
        const { data } = await api.get(API.SCHOOL_SERVICES_API.modalities.list, { params: { per_page: 500 } })
        offerModalities.value = data?.items ?? data?.data ?? data ?? []
    } catch {
        offerModalities.value = []
    }
    // Preselección: un solo campus → fijarlo; si no, que el usuario elija.
    offerCampusId.value = offerCampuses.value.length === 1 ? offerCampuses.value[0].id : null
    syncSingleModality()
}

/* ---------- Filtro de la lista (mismo origen que el alta) ----------
 * El tipo de modalidad se deriva de las modalidades del campus seleccionado
 * (no del catálogo global), y campus/tipo se auto-fijan y bloquean si hay una
 * sola opción, de modo que la lista muestra las ofertas sin filtrado manual. */
const filterTypes = computed(() => {
    const map = new Map<number, string>()
    for (const m of offerModalities.value) {
        if (m.campusId === selectedCampusId.value && m.modalityTypeId != null) {
            map.set(m.modalityTypeId, m.modalityType?.name ?? `Tipo #${m.modalityTypeId}`)
        }
    }
    return Array.from(map, ([id, name]) => ({ id, name }))
})
const filterCampusLocked = computed(() => offerCampuses.value.length <= 1)
const filterTypeLocked = computed(() => selectedCampusId.value != null && filterTypes.value.length <= 1)

function autoSelectSingleType() {
    if (selectedCampusId.value != null && filterTypes.value.length === 1) {
        selectedModalityTypeId.value = filterTypes.value[0].id
    }
}
/** Un solo campus → fijarlo; su único tipo → fijarlo (para que la lista cargue sola). */
function autoSelectFilters() {
    if (offerCampuses.value.length === 1) {
        selectedCampusId.value = offerCampuses.value[0].id
    }
    autoSelectSingleType()
}
/** Al cambiar el campus del filtro, revalida/auto-fija el tipo y recarga. */
function onFilterCampusChange() {
    if (! filterTypes.value.some(t => t.id === selectedModalityTypeId.value)) {
        selectedModalityTypeId.value = null
    }
    autoSelectSingleType()
    onFilterChange()
}

async function openCreate() {
    editing.value = null
    resetForm()
    offerCampusId.value = null
    createKey.value++ // remonta el select de carrera para limpiar su estado interno
    await loadOfferModalities()
    modalOpen.value = true
}

async function openEdit(row: AcademicOfferType) {
    editing.value = row
    resetForm()
    // Hidratar por id (el listado puede no traer todos los campos).
    try {
        const { data } = await api.get(API.SCHOOL_SERVICES_API.academicOffers.byId(row.id))
        form.modalityId = data.modalityId
        form.careerId   = data.careerId
        form.status     = data.status
        editing.value   = data
    } catch {
        toast.error('No se pudo cargar la oferta académica.')
        return
    }
    modalOpen.value = true
}

async function submitForm() {
    formError.value = null

    if (!editing.value) {
        if (!form.modalityId) { formError.value = 'La modalidad es requerida.'; return }
        if (!form.careerId)   { formError.value = 'La carrera es requerida.'; return }
    }

    submitting.value = true
    try {
        if (editing.value) {
            await api.put(API.SCHOOL_SERVICES_API.academicOffers.update(editing.value.id), {
                modality_id: form.modalityId,
                career_id:   form.careerId,
                status:      form.status,
            })
            toast.success('Oferta actualizada.')
        } else {
            await api.post(API.SCHOOL_SERVICES_API.academicOffers.create, {
                modality_id: form.modalityId,
                career_id:   form.careerId,
                status:      1,
            })
            toast.success('Oferta creada.')
        }
        modalOpen.value = false
        if (bothFiltersSelected.value) fetchData()
    } catch (e: any) {
        formError.value = e?.response?.data?.message ?? 'Error al guardar.'
    } finally {
        submitting.value = false
    }
}

/* ---------- Eliminar ---------- */
async function confirmDelete(row: AcademicOfferType) {
    const ok = await confirm({
        title: 'Eliminar oferta académica',
        message: `¿Eliminar la oferta de "${row.career?.name ?? `Carrera #${row.careerId}`}"? Esta acción no se puede deshacer.`,
        variant: 'danger',
        confirmText: 'Eliminar',
    })
    if (!ok) return
    try {
        await api.delete(API.SCHOOL_SERVICES_API.academicOffers.delete(row.id))
        toast.success('Oferta eliminada.')
        if (bothFiltersSelected.value) fetchData()
    } catch (e: any) {
        toast.error(e?.response?.data?.message ?? 'Error al eliminar la oferta.')
    }
}
</script>
