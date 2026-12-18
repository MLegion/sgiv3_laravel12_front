<template>
    <div class="space-y-6">
        <div class="flex flex-wrap items-center justify-between gap-2">
            <h1 class="text-xl font-semibold text-slate-800 uppercase">Oferta Académica</h1>
            <div class="flex gap-2">
                <button class="px-3 py-2 text-sm border rounded-lg hover:bg-slate-50" @click="router.back()">REGRESAR</button>
            </div>
        </div>

        <div v-if="loading" role="status" class="space-y-6">
            <span class="sr-only">Cargando…</span>
            <div aria-hidden="true" class="bg-white border rounded-xl shadow-sm p-6">
                <SkeletonText :lines="3" />
            </div>
            <div aria-hidden="true" class="bg-white border rounded-xl shadow-sm p-6">
                <SkeletonText :lines="4" />
            </div>
        </div>

        <template v-else-if="offer">
            <!-- Info -->
            <div class="bg-white border rounded-xl shadow-sm p-6">
                <h2 class="text-sm font-semibold text-slate-500 uppercase mb-4">Información</h2>
                <dl class="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
                    <div><dt class="text-slate-400 text-xs uppercase">Carrera</dt><dd class="font-medium">{{ offer.career?.name ?? offer.careerId }}</dd></div>
                    <div><dt class="text-slate-400 text-xs uppercase">Modalidad</dt><dd>{{ offer.modality?.modalityType?.name ?? offer.modalityId }}</dd></div>
                    <div><dt class="text-slate-400 text-xs uppercase">Plantel</dt><dd>{{ offer.modality?.campus?.name ?? '-' }}</dd></div>
                    <div>
                        <dt class="text-slate-400 text-xs uppercase">Estado</dt>
                        <dd><span class="px-2 py-1 text-xs font-semibold rounded-full" :class="offer.status === 1 ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-600'">
                            {{ offer.status === 1 ? 'ACTIVA' : 'INACTIVA' }}
                        </span></dd>
                    </div>
                </dl>
            </div>

            <!-- Planes de estudio (auto-sincronizados por ciclo de vida) -->
            <div class="bg-white border rounded-xl shadow-sm p-6 space-y-4">
                <h2 class="text-sm font-semibold text-slate-500 uppercase">Planes de Estudio Vigentes</h2>

                <div v-if="loadingPlans" class="text-center text-slate-400 py-4">Cargando...</div>

                <div v-else-if="studyPlans.length === 0" class="text-sm text-slate-400 italic">
                    Sin planes de estudio vigentes para esta carrera.
                </div>

                <ul v-else class="divide-y">
                    <li v-for="sp in studyPlans" :key="sp.id" class="flex items-center justify-between py-3 text-sm">
                        <span class="text-slate-700">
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
            </div>
        </template>
    </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api } from '@/shared/services/api'
import { API } from '@/shared/api'
import { useToast } from '@/app/composables/useToast'
import SkeletonText from '@/app/components/ui/SkeletonText.vue'
import StudyPlanStatusBadge from '@/modules/superadmin/components/StudyPlanStatusBadge.vue'
import type { AcademicOfferType } from '@/modules/school-services/types/academic-offer.type'
import type { AcademicOfferStudyPlanType } from '@/modules/school-services/types/academic-offer-study-plan.type'

const route = useRoute()
const router = useRouter()
const toast = useToast()
const loading = ref(true)
const loadingPlans = ref(true)
const offer = ref<AcademicOfferType | null>(null)
const studyPlans = ref<AcademicOfferStudyPlanType[]>([])

async function fetchOffer() {
    loading.value = true
    try {
        const { data } = await api.get(API.SCHOOL_SERVICES_API.academicOffers.byId(route.params.id as string))
        offer.value = data
    } catch {
        toast.error('No se pudo cargar la oferta académica.')
    } finally { loading.value = false }
}

async function fetchStudyPlans() {
    loadingPlans.value = true
    try {
        const { data } = await api.get(API.SCHOOL_SERVICES_API.academicOffers.studyPlans(route.params.id as string))
        // El endpoint devuelve un resultado paginado { items, total, ... }.
        studyPlans.value = data.items ?? data.data ?? data
    } catch {
        toast.error('No se pudieron cargar los planes vinculados.')
    } finally { loadingPlans.value = false }
}

onMounted(() => {
    fetchOffer()
    fetchStudyPlans()
})
</script>
