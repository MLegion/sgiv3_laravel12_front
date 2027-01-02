<template>
    <div class="space-y-4">
        <div>
            <h1 class="text-xl font-semibold text-slate-800 uppercase">Ver Horarios</h1>
            <p class="text-sm text-slate-500 mt-1">
                Consulta los horarios <strong>ya liberados</strong> de todos los docentes de la institución.
            </p>
        </div>

        <!-- Filtros -->
        <div class="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 md:grid-cols-5 gap-3">
            <div>
                <label for="sv-period" class="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">Periodo</label>
                <select id="sv-period" v-model="periodId" class="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" @change="loadSchedules">
                    <option v-if="!visiblePeriods.length" :value="null">— Sin periodos con horario liberado —</option>
                    <option v-for="p in visiblePeriods" :key="p.id" :value="p.id">{{ p.name }}{{ p.is_active ? ' (activo)' : '' }}</option>
                </select>
                <ArchivedPeriodsToggle v-model="showArchivedPeriods" class="mt-2" />
            </div>
            <div>
                <label for="sv-campus" class="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">Campus</label>
                <select id="sv-campus" v-model="f.campus" class="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm">
                    <option value="">Todos</option>
                    <option v-for="v in opts.campus" :key="v" :value="v">{{ v }}</option>
                </select>
            </div>
            <div>
                <label for="sv-modality" class="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">Modalidad</label>
                <select id="sv-modality" v-model="f.modality" class="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm">
                    <option value="">Todas</option>
                    <option v-for="v in opts.modality" :key="v" :value="v">{{ v }}</option>
                </select>
            </div>
            <div>
                <label for="sv-career" class="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">Carrera</label>
                <select id="sv-career" v-model="f.career" class="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm">
                    <option value="">Todas</option>
                    <option v-for="v in opts.career" :key="v" :value="v">{{ v }}</option>
                </select>
            </div>
            <div>
                <label for="sv-teacher" class="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">Docente</label>
                <input id="sv-teacher" v-model="f.teacher" type="text" placeholder="Buscar docente…" class="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
            </div>
        </div>

        <div v-if="loading" class="text-sm text-slate-400 italic p-6 bg-white border rounded-xl">Cargando horarios…</div>
        <div v-else-if="!periodId" class="text-center text-sm text-slate-400 italic p-10 bg-white border rounded-xl">
            No hay periodos con el horario liberado para consultar.
        </div>
        <div v-else-if="!filtered.length" class="text-center text-sm text-slate-400 italic p-10 bg-white border rounded-xl">
            Sin bloques de horario para los filtros seleccionados.
        </div>

        <div v-else class="bg-white border rounded-xl shadow-sm overflow-hidden">
            <div class="px-4 py-2 border-b bg-slate-50 text-xs text-slate-500 flex items-center">
                <span>{{ filtered.length }} bloque(s)</span>
                <span class="ml-auto">{{ new Set(filtered.map(r => r.teacher)).size }} docente(s)</span>
            </div>
            <div class="overflow-x-auto">
                <table class="w-full text-sm">
                    <thead class="bg-slate-50 text-xs text-slate-500 uppercase">
                        <tr>
                            <th class="px-3 py-2 text-left">Día</th>
                            <th class="px-3 py-2 text-left">Horario</th>
                            <th class="px-3 py-2 text-left">Docente</th>
                            <th class="px-3 py-2 text-left">Materia</th>
                            <th class="px-3 py-2 text-left">Grupo</th>
                            <th class="px-3 py-2 text-left">Aula</th>
                            <th class="px-3 py-2 text-left">Carrera</th>
                            <th class="px-3 py-2 text-left">Modalidad</th>
                            <th class="px-3 py-2 text-left">Campus</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100">
                        <tr v-for="r in filtered" :key="r.id" class="hover:bg-slate-50">
                            <td class="px-3 py-2">{{ dayName(r.day) }}</td>
                            <td class="px-3 py-2 font-mono text-xs">{{ r.start }}–{{ r.end }}</td>
                            <td class="px-3 py-2 font-medium text-slate-800">{{ r.teacher }}</td>
                            <td class="px-3 py-2">{{ r.subject }}<span v-if="r.subject_code" class="text-slate-400 text-xs"> · {{ r.subject_code }}</span></td>
                            <td class="px-3 py-2">{{ r.group }}</td>
                            <td class="px-3 py-2">{{ r.place }}</td>
                            <td class="px-3 py-2">{{ r.career }}</td>
                            <td class="px-3 py-2">{{ r.modality }}</td>
                            <td class="px-3 py-2">{{ r.campus }}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, watch, onMounted } from 'vue'
import { api } from '@/shared/services/api'
import { API } from '@/shared/api'
import ArchivedPeriodsToggle from '@/app/components/ui/form/ArchivedPeriodsToggle.vue'

interface Period { id: number; name: string; status: string; is_active: boolean }
interface Block {
    id: number; day: number; start: string; end: string; teacher: string;
    subject: string; subject_code: string | null; group: string; shift: string;
    place: string; campus: string; modality: string; career: string;
}

const DAYS: Record<number, string> = { 1: 'Lunes', 2: 'Martes', 3: 'Miércoles', 4: 'Jueves', 5: 'Viernes', 6: 'Sábado', 7: 'Domingo' }
function dayName(d: number): string { return DAYS[d] ?? String(d) }

const periods  = ref<Period[]>([])
const periodId = ref<number | null>(null)
const rows     = ref<Block[]>([])
const loading  = ref(false)

// Estándar: los periodos archivados se ocultan por default; el checkbox los muestra.
const showArchivedPeriods = ref(false)
const visiblePeriods = computed(() =>
    showArchivedPeriods.value ? periods.value : periods.value.filter(p => p.status !== 'archived'),
)
// Si al ocultar archivados el periodo elegido quedó fuera, re-selecciona uno visible.
watch(showArchivedPeriods, () => {
    if (!visiblePeriods.value.some(p => p.id === periodId.value)) {
        periodId.value = (visiblePeriods.value.find(p => p.is_active) ?? visiblePeriods.value[0])?.id ?? null
        loadSchedules()
    }
})

const f = reactive({ campus: '', modality: '', career: '', teacher: '' })

function distinct(key: 'campus' | 'modality' | 'career'): string[] {
    return [...new Set(rows.value.map(r => r[key]).filter(Boolean))].sort()
}
const opts = computed(() => ({ campus: distinct('campus'), modality: distinct('modality'), career: distinct('career') }))

const filtered = computed(() => rows.value.filter(r =>
    (!f.campus || r.campus === f.campus) &&
    (!f.modality || r.modality === f.modality) &&
    (!f.career || r.career === f.career) &&
    (!f.teacher || r.teacher.toLowerCase().includes(f.teacher.toLowerCase())),
))

async function loadPeriods(): Promise<void> {
    try {
        const { data } = await api.get(API.SCHEDULES_API.view.periods)
        periods.value = data.items ?? []
        // Preselecciona el periodo ACTIVO; si no hay, el más reciente VISIBLE
        // (sin archivados, que están ocultos por default).
        periodId.value = (visiblePeriods.value.find(p => p.is_active) ?? visiblePeriods.value[0])?.id ?? null
    } catch { periods.value = []; periodId.value = null }
}

async function loadSchedules(): Promise<void> {
    if (!periodId.value) { rows.value = []; return }
    loading.value = true
    try {
        const { data } = await api.get(API.SCHEDULES_API.view.list(periodId.value))
        rows.value = data.items ?? []
    } catch { rows.value = [] }
    finally { loading.value = false }
}

onMounted(async () => {
    await loadPeriods()
    await loadSchedules()
})
</script>
