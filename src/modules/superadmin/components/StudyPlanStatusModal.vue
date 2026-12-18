<template>
    <BaseModal :model-value="modelValue" title="Cambiar estado del plan" size="md" @update:model-value="$emit('update:modelValue', $event)">
        <div v-if="plan" class="space-y-5">
            <div class="flex items-center justify-between gap-4">
                <div>
                    <p class="text-sm font-semibold text-slate-800">{{ plan.officialCode }}</p>
                    <p class="text-xs text-slate-500">{{ plan.career?.name ?? '—' }}</p>
                </div>
                <div class="text-right">
                    <p class="text-[10px] uppercase tracking-widest text-slate-400">Estado actual</p>
                    <StudyPlanStatusBadge :status="plan.status" />
                </div>
            </div>

            <div v-if="options.length" class="space-y-2">
                <p class="text-xs font-medium text-slate-500">Mover a:</p>
                <button
                    v-for="opt in options"
                    :key="opt"
                    type="button"
                    :disabled="submitting"
                    class="flex w-full items-center justify-between gap-3 rounded-lg border border-slate-200 px-4 py-3 text-left transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50"
                    @click="transition(opt)"
                >
                    <span class="flex items-center gap-3">
                        <StudyPlanStatusBadge :status="opt" />
                        <span class="text-xs text-slate-500">{{ STUDY_PLAN_STATUS_HELP[opt] }}</span>
                    </span>
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="h-4 w-4 text-slate-400">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                    </svg>
                </button>

                <p v-if="willActivate" class="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-700">
                    Al activar este plan, el plan activo vigente de la carrera pasará automáticamente a
                    «Por deprecar» (seguirá atendiendo a los alumnos actuales).
                </p>
            </div>

            <p v-else class="rounded-md bg-slate-50 px-3 py-3 text-xs text-slate-500">
                Este estado no admite más transiciones.
            </p>
        </div>
    </BaseModal>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import BaseModal from '@/app/components/ui/modal/BaseModal.vue'
import StudyPlanStatusBadge from '@/modules/superadmin/components/StudyPlanStatusBadge.vue'
import { api } from '@/shared/services/api'
import { API } from '@/shared/api'
import { useToast } from '@/app/composables/useToast'
import {
    allowedTransitions,
    studyPlanStatusLabel,
    STUDY_PLAN_STATUS_HELP,
    type StudyPlanStatus,
} from '@/modules/superadmin/constants/studyPlanStatus'
import type { StudyPlanType } from '@/modules/superadmin/types/study-plan.type'

const props = defineProps<{ modelValue: boolean; plan: StudyPlanType | null }>()
const emit = defineEmits<{
    'update:modelValue': [value: boolean]
    done: []
}>()

const submitting = ref(false)

const options = computed<StudyPlanStatus[]>(() => allowedTransitions(props.plan?.status))
const willActivate = computed(() => options.value.includes('active'))

async function transition(target: StudyPlanStatus) {
    if (!props.plan || submitting.value) return
    submitting.value = true
    try {
        await api.post(API.SUPERADMIN_API.studyPlans.transition(props.plan.id), { status: target })
        useToast().success(`Plan movido a «${studyPlanStatusLabel(target)}».`)
        emit('update:modelValue', false)
        emit('done')
    } catch (e: any) {
        useToast().error(e?.response?.data?.message ?? 'No se pudo cambiar el estado del plan.')
    } finally {
        submitting.value = false
    }
}
</script>
