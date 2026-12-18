<template>
    <span
        class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-widest"
        :class="badgeClass"
        :title="help"
    >
        {{ label }}
    </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import {
    STUDY_PLAN_STATUS_BADGE,
    STUDY_PLAN_STATUS_HELP,
    studyPlanStatusLabel,
    type StudyPlanStatus,
} from '@/modules/superadmin/constants/studyPlanStatus'

const props = defineProps<{ status?: StudyPlanStatus | null }>()

const label = computed(() => studyPlanStatusLabel(props.status))
const badgeClass = computed(() =>
    props.status ? STUDY_PLAN_STATUS_BADGE[props.status] ?? 'bg-slate-100 text-slate-600' : 'bg-slate-100 text-slate-600',
)
const help = computed(() => (props.status ? STUDY_PLAN_STATUS_HELP[props.status] ?? '' : ''))
</script>
