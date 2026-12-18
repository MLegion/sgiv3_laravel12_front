<template>
    <div class="space-y-4">
        <div class="flex items-center justify-between">
            <h1 class="text-xl font-semibold text-slate-800 uppercase">Oferta por Plan de Estudio</h1>
        </div>

        <div class="bg-white rounded-lg shadow p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
            <label class="block">
                <span class="text-[10px] font-black uppercase tracking-wider text-slate-400">Campus</span>
                <select
                    v-model="selectedCampusId"
                    @change="fetchOffers"
                    class="mt-1 w-full border-2 rounded-lg px-3 py-2 text-sm border-slate-200 focus:border-blue-500 outline-none"
                >
                    <option :value="null">TODOS</option>
                    <option v-for="c in campuses" :key="c.id" :value="c.id">{{ c.name }}</option>
                </select>
            </label>
            <label class="block">
                <span class="text-[10px] font-black uppercase tracking-wider text-slate-400">Tipo de modalidad</span>
                <select
                    v-model="selectedModalityTypeId"
                    @change="fetchOffers"
                    class="mt-1 w-full border-2 rounded-lg px-3 py-2 text-sm border-slate-200 focus:border-blue-500 outline-none"
                >
                    <option :value="null">TODOS</option>
                    <option v-for="t in modalityTypes" :key="t.id" :value="t.id">{{ t.name }}</option>
                </select>
            </label>
        </div>

        <div v-if="!bothFiltersSelected" class="bg-white border rounded-xl p-8 text-center text-sm text-slate-400 italic">
            Selecciona un campus y un tipo de modalidad para ver las ofertas.
        </div>

        <div v-else-if="loading" role="status" class="space-y-3">
            <span class="sr-only">Cargando ofertas…</span>
            <div
                v-for="n in 3"
                :key="n"
                aria-hidden="true"
                class="bg-white border rounded-xl shadow-sm overflow-hidden"
            >
                <div class="w-full flex items-center justify-between px-6 py-4">
                    <div class="flex items-center gap-4">
                        <div class="space-y-2">
                            <div class="h-4 w-48 rounded bg-slate-200 animate-pulse motion-reduce:animate-none"></div>
                            <div class="h-2.5 w-32 rounded bg-slate-200 animate-pulse motion-reduce:animate-none"></div>
                        </div>
                        <div class="h-4 w-16 rounded-full bg-slate-200 animate-pulse motion-reduce:animate-none"></div>
                    </div>
                    <div class="flex items-center gap-3">
                        <div class="h-3 w-16 rounded bg-slate-200 animate-pulse motion-reduce:animate-none"></div>
                        <div class="h-4 w-4 rounded bg-slate-200 animate-pulse motion-reduce:animate-none"></div>
                    </div>
                </div>
            </div>
        </div>

        <div v-else-if="offers.length === 0" class="bg-white border rounded-xl p-8 text-center text-sm text-slate-400 italic">
            No hay ofertas académicas registradas con esos filtros.
        </div>

        <div v-else class="space-y-3">
            <div
                v-for="offer in offers"
                :key="offer.id"
                class="bg-white border rounded-xl shadow-sm overflow-hidden"
            >
                <!-- Cabecera de la oferta -->
                <button
                    type="button"
                    :aria-expanded="expanded.has(offer.id)"
                    class="w-full flex items-center justify-between px-6 py-4 text-left hover:bg-slate-50 transition"
                    @click="toggle(offer)"
                >
                    <div class="flex items-center gap-4">
                        <div>
                            <p class="text-sm font-semibold text-slate-800">
                                {{ offer.career?.name ?? `Carrera #${offer.careerId}` }}
                            </p>
                            <p class="text-xs text-slate-400 mt-0.5">
                                {{ offer.modality?.modalityType?.name ?? '-' }} ·
                                {{ offer.modality?.campus?.name ?? '-' }}
                            </p>
                        </div>
                        <span
                            class="px-2 py-0.5 text-[10px] font-bold rounded-full"
                            :class="offer.status === 1 ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'"
                        >
                            {{ offer.status === 1 ? 'ACTIVA' : 'INACTIVA' }}
                        </span>
                    </div>
                    <div class="flex items-center gap-3">
                        <span class="text-xs text-slate-400">
                            {{ studyPlansMap[offer.id]?.length ?? offer.studyPlansCount ?? 0 }} plan(es)
                        </span>
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none" viewBox="0 0 24 24"
                            stroke-width="2" stroke="currentColor"
                            class="w-4 h-4 text-slate-400 transition-transform"
                            :class="expanded.has(offer.id) ? 'rotate-180' : ''"
                        >
                            <path stroke-linecap="round" stroke-linejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                        </svg>
                    </div>
                </button>

                <!-- Planes de estudio -->
                <div v-if="expanded.has(offer.id)" role="region" class="border-t px-6 py-4 space-y-3">
                    <div v-if="loadingPlans.has(offer.id)" class="text-xs text-slate-400">Cargando planes...</div>

                    <template v-else>
                        <div v-if="(studyPlansMap[offer.id] ?? []).length === 0" class="text-xs text-slate-400 italic">
                            Sin planes de estudio vigentes para esta carrera.
                        </div>

                        <ul v-else class="divide-y">
                            <li
                                v-for="sp in studyPlansMap[offer.id]"
                                :key="sp.id"
                                class="flex items-center justify-between py-2 text-sm"
                            >
                                <span class="flex items-center gap-2 text-slate-700">
                                    {{ (sp.studyPlan as any)?.officialCode ?? (sp.studyPlan as any)?.name ?? `Plan #${sp.studyPlanId}` }}
                                </span>
                                <StudyPlanStatusBadge :status="(sp.studyPlan as any)?.status" />
                            </li>
                        </ul>

                        <p class="flex items-center gap-1.5 text-[11px] text-slate-400 italic">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-3.5 h-3.5">
                                <path stroke-linecap="round" stroke-linejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" />
                            </svg>
                            La vinculación es automática: la oferta toma el plan ACTIVO de la carrera y conserva los planes POR DEPRECAR para los alumnos actuales.
                        </p>
                    </template>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { api } from '@/shared/services/api'
import { API } from '@/shared/api'
import { useToast } from '@/app/composables/useToast'
import StudyPlanStatusBadge from '@/modules/superadmin/components/StudyPlanStatusBadge.vue'
import type { AcademicOfferType } from '@/modules/school-services/types/academic-offer.type'
import type { AcademicOfferStudyPlanType } from '@/modules/school-services/types/academic-offer-study-plan.type'

const toast = useToast()
const loading = ref(true)
const offers = ref<AcademicOfferType[]>([])
const expanded = ref<Set<number>>(new Set())
const loadingPlans = ref<Set<number>>(new Set())
const studyPlansMap = reactive<Record<number, AcademicOfferStudyPlanType[]>>({})

/* ---------- Filtros ---------- */
interface Catalog { id: number; name: string }
const campuses      = ref<Catalog[]>([])
const modalityTypes = ref<Catalog[]>([])

/* Persistencia en sessionStorage para no perder filtros al navegar a
   vincular/desvincular plan y regresar. */
const FILTERS_KEY = 'sgiv3:offer-study-plans-page:filters'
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
const savedFilters = loadSavedFilters()
const selectedCampusId       = ref<number | null>(savedFilters.campusId)
const selectedModalityTypeId = ref<number | null>(savedFilters.modalityTypeId)

function persistFilters() {
    sessionStorage.setItem(FILTERS_KEY, JSON.stringify({
        campusId:       selectedCampusId.value,
        modalityTypeId: selectedModalityTypeId.value,
    }))
}

const bothFiltersSelected = computed(
    () => !!selectedCampusId.value && !!selectedModalityTypeId.value
)

async function fetchOffers() {
    persistFilters()
    if (!bothFiltersSelected.value) {
        offers.value = []
        return
    }
    loading.value = true
    try {
        const { data } = await api.get(API.SCHOOL_SERVICES_API.academicOffers.list, {
            params: {
                per_page: 200,
                search: {
                    campus_id:        selectedCampusId.value,
                    modality_type_id: selectedModalityTypeId.value,
                },
            },
        })
        offers.value = data.items ?? []
    } catch {
        offers.value = []
        toast.error('No se pudieron cargar las ofertas.')
    } finally {
        loading.value = false
    }
}

async function loadCatalogs() {
    try {
        const [c, t] = await Promise.all([
            api.get(API.SCHOOL_SERVICES_API.campuses.list, { params: { per_page: 500, status: 1 } }),
            api.get(API.SUPERADMIN_API.modalityTypes.list, { params: { per_page: 100 } }),
        ])
        campuses.value      = c.data?.items ?? c.data?.data ?? c.data ?? []
        modalityTypes.value = t.data?.items ?? t.data?.data ?? t.data ?? []
    } catch {
        campuses.value = []
        modalityTypes.value = []
        toast.error('No se pudieron cargar los catálogos.')
    }
}

async function fetchStudyPlans(offerId: number) {
    loadingPlans.value.add(offerId)
    try {
        const { data } = await api.get(API.SCHOOL_SERVICES_API.academicOffers.studyPlans(offerId))
        studyPlansMap[offerId] = data.items ?? data
    } catch {
        toast.error('No se pudieron cargar los planes de la oferta.')
    } finally {
        loadingPlans.value.delete(offerId)
    }
}

async function toggle(offer: AcademicOfferType) {
    if (expanded.value.has(offer.id)) {
        expanded.value.delete(offer.id)
    } else {
        expanded.value.add(offer.id)
        if (!studyPlansMap[offer.id]) {
            await fetchStudyPlans(offer.id)
        }
    }
}

onMounted(async () => {
    loading.value = false
    await loadCatalogs()
    // Si el usuario ya tenía filtros guardados, recargar sus ofertas automáticamente.
    if (bothFiltersSelected.value) {
        await fetchOffers()
    }
})
</script>
