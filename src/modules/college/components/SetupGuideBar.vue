<template>
    <!-- Barra guiada persistente: solo COLLEGE_ADMIN (applies) y hasta el 100%.
         Acompaña en TODAS las pantallas y empuja al siguiente paso pendiente. -->
    <div v-if="show" class="border-b border-[var(--app-accent-border)] bg-[var(--app-accent-soft)] text-[var(--app-accent-ink)]">
        <div class="mx-auto flex max-w-[1920px] items-center gap-2 px-4 py-2 text-sm sm:gap-3 md:px-6">
            <span class="shrink-0 rounded-full bg-[var(--app-accent)] px-2 py-0.5 text-xs font-bold text-[var(--app-accent-contrast)]">
                {{ data!.done }}/{{ data!.total }}
            </span>
            <!-- La etiqueta se oculta en móvil para dejar aire al "siguiente paso". -->
            <span class="hidden shrink-0 font-semibold sm:inline">Puesta en marcha</span>

            <span v-if="data!.next" class="min-w-0 flex-1 truncate text-[var(--app-accent-strong)]" :title="data!.next.title">
                <span class="hidden sm:inline">Siguiente: </span><strong>{{ data!.next.title }}</strong>
            </span>
            <span v-else class="min-w-0 flex-1 truncate text-[var(--app-accent-strong)]">Revisa los pasos pendientes.</span>

            <button
                v-if="data!.next?.route"
                type="button"
                class="shrink-0 rounded-lg bg-[var(--app-accent)] px-3 py-1 text-xs font-semibold text-[var(--app-accent-contrast)] hover:bg-[var(--app-accent-hover)]"
                @click="goNext"
            >
                Ir
            </button>
            <button
                type="button"
                class="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-[var(--app-accent-hover)] hover:bg-[var(--app-accent-soft-2)]"
                :aria-expanded="expanded"
                @click="expanded = !expanded"
            >
                <!-- Texto en pantallas con espacio; solo "Pasos" en móvil. -->
                <span class="hidden sm:inline">{{ expanded ? 'Ocultar' : 'Ver todo' }}</span>
                <span class="sm:hidden">Pasos</span>
            </button>
        </div>

        <!-- Panel expandible: checklist completo, navegable sin salir del flujo. -->
        <div v-if="expanded" class="mx-auto max-w-[1920px] px-4 pb-3 md:px-6">
            <ul class="grid grid-cols-1 gap-1 sm:grid-cols-2 lg:grid-cols-3">
                <li
                    v-for="step in data!.steps"
                    :key="step.id"
                    class="flex items-center gap-2 rounded-lg px-2 py-1.5"
                    :class="step.id === nextId ? 'bg-white ring-1 ring-[var(--app-accent-ring)]' : ''"
                >
                    <CheckCircleIcon v-if="step.state === 'done'" class="h-4 w-4 shrink-0 text-emerald-500" />
                    <ClockIcon v-else class="h-4 w-4 shrink-0" :class="step.id === nextId ? 'text-[var(--app-accent)]' : 'text-amber-400'" />
                    <component
                        :is="step.actionRoute ? 'router-link' : 'span'"
                        :to="step.actionRoute || undefined"
                        class="min-w-0 flex-1 truncate text-xs"
                        :title="step.title"
                        :class="step.state === 'done' ? 'text-[var(--app-accent-muted)] line-through' : 'text-[var(--app-accent-ink)] hover:text-[var(--app-accent-hover)]'"
                    >
                        {{ step.title }}
                    </component>
                    <span v-if="step.id === nextId" class="shrink-0 text-[10px] font-bold uppercase text-[var(--app-accent)]">Siguiente</span>
                </li>
            </ul>
            <router-link to="/guidance" class="mt-2 inline-block text-xs font-semibold text-[var(--app-accent)] hover:text-[var(--app-accent-strong)]">
                Abrir el Centro de Ayuda
            </router-link>
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { CheckCircleIcon, ClockIcon } from '@heroicons/vue/24/outline'
import { useSetupChecklist } from '@/modules/college/composables/useSetupChecklist'

const route = useRoute()
const router = useRouter()
const { data, load } = useSetupChecklist()
const expanded = ref(false)

const show = computed(() => !!data.value?.applies && data.value.done < data.value.total)
const nextId = computed(() => data.value?.steps.find(s => s.state === 'pending')?.id ?? null)

function goNext(): void {
    const r = data.value?.next?.route
    if (r) router.push(r)
}

onMounted(() => { load(true) })

// Re-chequea el avance al cambiar de pantalla: tras completar un paso y navegar,
// la barra ya apunta al siguiente pendiente (flujo pantalla → pantalla).
watch(() => route.fullPath, () => { load(true) })
</script>
