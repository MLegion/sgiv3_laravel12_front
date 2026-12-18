<template>
    <!-- Barra guiada persistente: solo COLLEGE_ADMIN (applies) y hasta el 100%.
         Acompaña en TODAS las pantallas y empuja al siguiente paso pendiente. -->
    <div v-if="show" class="border-b border-indigo-200 bg-indigo-50 text-indigo-900">
        <div class="mx-auto flex max-w-[1920px] items-center gap-3 px-4 py-2 text-sm md:px-6">
            <span class="shrink-0 rounded-full bg-indigo-600 px-2 py-0.5 text-xs font-bold text-white">
                {{ data!.done }}/{{ data!.total }}
            </span>
            <span class="font-semibold">Puesta en marcha</span>

            <span v-if="data!.next" class="min-w-0 flex-1 truncate text-indigo-800">
                Siguiente: <strong>{{ data!.next.title }}</strong>
            </span>
            <span v-else class="min-w-0 flex-1 truncate text-indigo-800">Revisa los pasos pendientes.</span>

            <button
                v-if="data!.next?.route"
                type="button"
                class="shrink-0 rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-700"
                @click="goNext"
            >
                Ir →
            </button>
            <button
                type="button"
                class="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                :aria-expanded="expanded"
                @click="expanded = !expanded"
            >
                {{ expanded ? 'Ocultar ▲' : 'Ver todo ▼' }}
            </button>
        </div>

        <!-- Panel expandible: checklist completo, navegable sin salir del flujo. -->
        <div v-if="expanded" class="mx-auto max-w-[1920px] px-4 pb-3 md:px-6">
            <ul class="grid grid-cols-1 gap-1 sm:grid-cols-2 lg:grid-cols-3">
                <li
                    v-for="step in data!.steps"
                    :key="step.id"
                    class="flex items-center gap-2 rounded-lg px-2 py-1.5"
                    :class="step.id === nextId ? 'bg-white ring-1 ring-indigo-300' : ''"
                >
                    <CheckCircleIcon v-if="step.state === 'done'" class="h-4 w-4 shrink-0 text-emerald-500" />
                    <span v-else class="h-4 w-4 shrink-0 rounded-full border-2" :class="step.id === nextId ? 'border-indigo-500' : 'border-indigo-300'"></span>
                    <component
                        :is="step.actionRoute ? 'router-link' : 'span'"
                        :to="step.actionRoute || undefined"
                        class="min-w-0 flex-1 truncate text-xs"
                        :class="step.state === 'done' ? 'text-indigo-400 line-through' : 'text-indigo-900 hover:text-indigo-700'"
                    >
                        {{ step.title }}
                    </component>
                    <span v-if="step.id === nextId" class="shrink-0 text-[10px] font-bold uppercase text-indigo-600">Siguiente</span>
                </li>
            </ul>
            <router-link to="/guidance" class="mt-2 inline-block text-xs font-semibold text-indigo-600 hover:text-indigo-800">
                Abrir el Centro de Ayuda →
            </router-link>
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { CheckCircleIcon } from '@heroicons/vue/24/outline'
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
