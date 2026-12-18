<template>
    <!-- Tarjeta de acompañamiento en el Inicio: solo COLLEGE_ADMIN y mientras falten pasos. -->
    <section
        v-if="show"
        class="rounded-xl border border-slate-200 bg-white p-5"
        aria-labelledby="setup-card-title"
    >
        <div class="flex items-center justify-between gap-3">
            <div>
                <h2 id="setup-card-title" class="text-sm font-black uppercase tracking-widest text-slate-600">
                    Puesta en marcha
                </h2>
                <p class="mt-0.5 text-xs text-slate-500">
                    Pasos para dejar el sistema listo para operar.
                </p>
            </div>
            <span class="shrink-0 text-lg font-bold text-[var(--app-accent)]">{{ data!.done }}/{{ data!.total }}</span>
        </div>

        <!-- Barra de progreso -->
        <div
            class="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100"
            role="progressbar" :aria-valuenow="pct" aria-valuemin="0" aria-valuemax="100"
            :aria-label="`Avance de puesta en marcha: ${pct}%`"
        >
            <div class="h-full rounded-full bg-[var(--app-accent)] transition-all" :style="{ width: pct + '%' }"></div>
        </div>

        <ul class="mt-4 space-y-1.5">
            <li
                v-for="step in data!.steps"
                :key="step.id"
                class="flex items-center gap-2.5 rounded-lg px-2 py-1.5"
                :class="step.id === nextId ? 'bg-[var(--app-accent-soft)]' : ''"
            >
                <CheckCircleIcon v-if="step.state === 'done'" class="h-4 w-4 shrink-0 text-emerald-500" />
                <ClockIcon v-else class="h-4 w-4 shrink-0" :class="step.id === nextId ? 'text-[var(--app-accent)]' : 'text-amber-400'" />

                <component
                    :is="step.actionRoute ? 'router-link' : 'span'"
                    :to="step.actionRoute || undefined"
                    class="min-w-0 flex-1 truncate text-sm"
                    :title="step.title"
                    :class="[
                        step.state === 'done' ? 'text-slate-400 line-through' : 'text-slate-700',
                        step.actionRoute ? 'hover:text-[var(--app-accent-hover)]' : '',
                    ]"
                >
                    {{ step.title }}
                </component>

                <span v-if="step.id === nextId" class="shrink-0 rounded-full bg-[var(--app-accent)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--app-accent-contrast)]">
                    Siguiente
                </span>
                <ExclamationTriangleIcon v-else-if="step.alert" class="h-4 w-4 shrink-0 text-amber-500" title="Dato pendiente" />
            </li>
        </ul>

        <router-link
            to="/guidance"
            class="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[var(--app-accent)] hover:text-[var(--app-accent-strong)]"
        >
            Abrir el Centro de Ayuda
        </router-link>
    </section>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { CheckCircleIcon, ClockIcon, ExclamationTriangleIcon } from '@heroicons/vue/24/outline'
import { useSetupChecklist } from '@/modules/college/composables/useSetupChecklist'

const { data, load } = useSetupChecklist()

const show = computed(() => !!data.value?.applies && data.value.done < data.value.total)
const pct = computed(() => (data.value && data.value.total > 0) ? Math.round((data.value.done / data.value.total) * 100) : 0)

/** Id del primer paso pendiente (el "siguiente" a resaltar). */
const nextId = computed(() => data.value?.steps.find(s => s.state === 'pending')?.id ?? null)

onMounted(() => { load(true) })
</script>
