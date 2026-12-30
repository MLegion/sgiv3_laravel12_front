<template>
    <div class="space-y-4">
        <div>
            <h1 class="text-xl font-semibold text-slate-800 uppercase">Alumnos por grupo</h1>
            <p class="text-sm text-slate-500 mt-1">
                Consulta quién está en cada grupo y, si hace falta, <strong>mueve</strong> a un alumno a otro grupo o <strong>sácalo</strong>.
            </p>
        </div>

        <!-- Filtros -->
        <div class="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 md:grid-cols-5 gap-3">
            <div>
                <label for="sgr-period" class="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">Periodo</label>
                <select id="sgr-period" v-model="filters.collegeAcademicPeriodId" class="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm">
                    <option :value="null">-- Selecciona --</option>
                    <option v-for="p in periods" :key="p.id" :value="p.id">{{ p.academicPeriod?.name || p.academic_period?.name || `Periodo ${p.id}` }}</option>
                </select>
            </div>
            <div>
                <label for="sgr-plan" class="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">Plan de Estudio</label>
                <select id="sgr-plan" v-model="filters.studyPlanId" class="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm">
                    <option :value="null">-- Selecciona --</option>
                    <option v-for="sp in studyPlans" :key="sp.id" :value="sp.id">{{ sp.name }}</option>
                </select>
            </div>
            <div>
                <label for="sgr-modality" class="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">Modalidad</label>
                <select id="sgr-modality" v-model="filters.modalityId" class="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm">
                    <option :value="null">-- Selecciona --</option>
                    <option v-for="m in modalities" :key="m.id" :value="m.id">{{ (m.campus?.name ?? '') + ' — ' + (m.modalityType?.name ?? '') }}</option>
                </select>
            </div>
            <div>
                <label for="sgr-sem" class="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">Semestre</label>
                <select id="sgr-sem" v-model.number="filters.semester" class="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm">
                    <option v-for="n in 12" :key="n" :value="n">{{ n }}</option>
                </select>
            </div>
            <div class="flex items-end">
                <button :disabled="!canLoad || loading"
                    class="w-full px-4 py-2 bg-indigo-600 text-white text-sm font-bold rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition"
                    @click="loadGroups">{{ loading ? 'Cargando...' : 'Cargar grupos' }}</button>
            </div>
        </div>

        <div v-if="banner" class="text-sm px-4 py-3 rounded-lg border bg-red-50 text-red-700 border-red-100">{{ banner }}</div>

        <template v-if="loaded">
            <!-- Rejilla de grupos -->
            <div v-if="!groups.length" class="text-center text-sm text-slate-400 italic py-10 bg-white border rounded-xl">
                No hay grupos para esta cohorte (periodo/plan/modalidad/semestre).
            </div>
            <div v-else class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                <button v-for="g in groups" :key="g.id" type="button"
                    class="text-left border rounded-xl p-3 transition hover:shadow-sm"
                    :class="selectedGroup?.id === g.id ? 'border-indigo-400 ring-2 ring-indigo-100 bg-indigo-50/40' : 'border-slate-200 bg-white'"
                    @click="selectGroup(g)">
                    <div class="flex items-center justify-between">
                        <span class="font-bold text-slate-800">{{ g.name }}</span>
                        <span class="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">T: {{ g.shift }}</span>
                    </div>
                    <div class="mt-2 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div class="h-full" :class="barColor(g)" :style="{ width: percent(g) + '%' }"></div>
                    </div>
                    <div class="mt-1 flex items-center justify-between text-[11px]">
                        <span class="text-slate-500">{{ g.occupancy }} / {{ g.capacity }}</span>
                        <span class="font-bold" :class="stateColor(g)">{{ stateLabel(g) }}</span>
                    </div>
                </button>
            </div>

            <!-- Roster del grupo seleccionado -->
            <div v-if="selectedGroup" class="bg-white border rounded-xl shadow-sm overflow-hidden">
                <div class="px-4 py-3 border-b bg-slate-50 flex items-center gap-2 flex-wrap">
                    <span class="font-bold text-slate-800 text-base">Grupo {{ selectedGroup.name }}</span>
                    <span class="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full"
                        :class="filters.semester === 1 ? 'bg-emerald-50 text-emerald-700' : 'bg-indigo-50 text-indigo-700'">
                        {{ filters.semester === 1 ? '1er semestre · Bloque' : `Semestre ${filters.semester}` }}
                    </span>
                    <span class="text-xs text-slate-400 ml-auto">{{ rosterCount }} alumno(s)</span>
                </div>

                <!-- Aviso para semestres posteriores (pertenencia derivada de materias) -->
                <div v-if="rosterMode === 'derived'" class="px-4 py-2 bg-indigo-50/60 border-b border-indigo-100 text-xs text-indigo-700">
                    Pertenencia <strong>derivada</strong>: sale de las materias que el alumno cursa en reinscripción. “Materias aquí” = cuántas de sus materias están en este grupo; un <strong>irregular</strong> tiene materias en varios grupos.
                </div>

                <div v-if="loadingRoster" class="text-sm text-slate-400 italic p-6">Cargando alumnos…</div>
                <div v-else-if="!rosterCount" class="text-sm text-slate-400 italic p-6">Este grupo no tiene alumnos.</div>

                <!-- Roster de BLOQUE (1er semestre) -->
                <table v-else-if="rosterMode === 'block'" class="w-full text-sm">
                    <thead class="bg-slate-50 text-xs text-slate-500 uppercase">
                        <tr>
                            <th class="px-4 py-2 text-left">Núm. control</th>
                            <th class="px-4 py-2 text-left">Alumno</th>
                            <th class="px-4 py-2 text-left">Origen</th>
                            <th class="px-4 py-2 text-right">Acciones</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100">
                        <tr v-for="s in roster" :key="s.id" class="hover:bg-slate-50">
                            <td class="px-4 py-2 font-mono text-xs text-slate-500">{{ s.num_control || '—' }}</td>
                            <td class="px-4 py-2 font-medium text-slate-800">{{ s.full_name }}</td>
                            <td class="px-4 py-2">
                                <span class="text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded"
                                    :class="s.source === 'INSCRIPCION' ? 'bg-indigo-50 text-indigo-600' : 'bg-amber-50 text-amber-700'">{{ s.source }}</span>
                            </td>
                            <td class="px-4 py-2 text-right whitespace-nowrap">
                                <button class="px-2.5 py-1 text-xs font-semibold rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                                    :disabled="busyStudentId === s.id" @click="openMove(s)">Mover</button>
                                <button class="ml-1 px-2.5 py-1 text-xs font-semibold rounded-lg bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50"
                                    :disabled="busyStudentId === s.id" @click="removeStudent(s)">{{ busyStudentId === s.id ? '…' : 'Sacar' }}</button>
                            </td>
                        </tr>
                    </tbody>
                </table>

                <!-- Roster DERIVADO (semestres posteriores) -->
                <table v-else class="w-full text-sm">
                    <thead class="bg-slate-50 text-xs text-slate-500 uppercase">
                        <tr>
                            <th class="px-4 py-2 text-left">Núm. control</th>
                            <th class="px-4 py-2 text-left">Alumno</th>
                            <th class="px-4 py-2 text-left">Materias aquí</th>
                            <th class="px-4 py-2 text-right">Acciones</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100">
                        <tr v-for="s in derivedRoster" :key="s.id" class="hover:bg-slate-50" :class="s.irregular ? 'bg-amber-50/40' : ''">
                            <td class="px-4 py-2 font-mono text-xs text-slate-500">{{ s.num_control || '—' }}</td>
                            <td class="px-4 py-2 font-medium text-slate-800">
                                {{ s.full_name }}
                                <span v-if="s.irregular" class="ml-1 text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-700">Irregular</span>
                            </td>
                            <td class="px-4 py-2">
                                <span class="text-xs font-semibold px-2 py-0.5 rounded-full"
                                    :class="s.irregular ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'">
                                    {{ s.here_count }} / {{ s.total_count }}
                                </span>
                                <span v-if="s.irregular" class="ml-1 text-[11px] text-slate-400">({{ s.total_count - s.here_count }} en otro grupo)</span>
                            </td>
                            <td class="px-4 py-2 text-right whitespace-nowrap">
                                <button class="px-2.5 py-1 text-xs font-semibold rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                                    @click="openMoveDerived(s)">Mover en bloque</button>
                                <button class="ml-1 px-2.5 py-1 text-xs font-semibold rounded-lg border border-indigo-200 text-indigo-700 hover:bg-indigo-50"
                                    @click="openDetail(s)">Por detalle</button>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </template>

        <!-- Modal Mover (bloque): elegir grupo destino -->
        <BaseModal v-model="moveOpen" title="Mover alumno a otro grupo">
            <div v-if="moveName" class="space-y-4">
                <p class="text-sm text-slate-600">
                    Mover a <strong>{{ moveName }}</strong> del grupo <strong>{{ selectedGroup?.name }}</strong> a:
                </p>
                <p v-if="moveMode === 'derived'" class="text-xs text-indigo-700 bg-indigo-50 rounded-lg px-3 py-2">
                    En bloque: se reubican <strong>todas</strong> las materias que este alumno cursa en {{ selectedGroup?.name }} hacia el grupo destino (las que el destino imparta).
                </p>
                <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    <button v-for="g in moveTargets" :key="g.id" type="button"
                        class="text-left border rounded-lg p-2.5 transition"
                        :class="[
                            g.is_full ? 'opacity-50 cursor-not-allowed' : 'hover:border-indigo-400',
                            moveTarget?.id === g.id ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200',
                        ]"
                        :disabled="g.is_full"
                        @click="moveTarget = g">
                        <div class="font-bold text-slate-800">{{ g.name }}</div>
                        <div class="text-[11px] text-slate-500">{{ g.occupancy }}/{{ g.capacity }} · {{ stateLabel(g) }}</div>
                    </button>
                </div>
                <p v-if="moveError" class="text-sm text-rose-600">{{ moveError }}</p>
            </div>
            <template #footer>
                <button class="px-4 py-2 text-sm rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50" @click="moveOpen = false">Cancelar</button>
                <button class="px-4 py-2 text-sm rounded-lg bg-indigo-600 text-white font-semibold hover:bg-indigo-700 disabled:opacity-50"
                    :disabled="!moveTarget || moving" @click="confirmMove">{{ moving ? 'Moviendo…' : 'Confirmar movimiento' }}</button>
            </template>
        </BaseModal>

        <!-- Modal Mover por detalle (materia por materia) -->
        <BaseModal v-model="detailOpen" title="Mover por detalle (materia por materia)">
            <div v-if="detailStudent" class="space-y-3">
                <p class="text-sm text-slate-600">
                    Reubica materia por materia de <strong>{{ detailStudent.full_name }}</strong>. Lo que dejes en “Mantener” no cambia.
                </p>
                <table class="w-full text-sm">
                    <thead class="text-xs text-slate-500 uppercase">
                        <tr><th class="py-1.5 text-left">Materia</th><th class="py-1.5 text-left">Acción</th></tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100">
                        <tr v-for="sub in detailStudent.subjects" :key="sub.enrollment_id">
                            <td class="py-2 pr-2 font-medium text-slate-700">{{ sub.subject_name }}</td>
                            <td class="py-2">
                                <select v-model="detailChoices[sub.enrollment_id]" class="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm">
                                    <option :value="null">Mantener en {{ selectedGroup?.name }}</option>
                                    <option v-for="g in moveTargets" :key="g.id" :value="g.id" :disabled="g.is_full">Mover a {{ g.name }}{{ g.is_full ? ' (lleno)' : '' }}</option>
                                </select>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
            <template #footer>
                <button class="px-4 py-2 text-sm rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50" @click="detailOpen = false">Cancelar</button>
                <button class="px-4 py-2 text-sm rounded-lg bg-indigo-600 text-white font-semibold hover:bg-indigo-700 disabled:opacity-50"
                    :disabled="detailBusy || !hasDetailChanges" @click="applyDetail">{{ detailBusy ? 'Aplicando…' : 'Aplicar cambios' }}</button>
            </template>
        </BaseModal>
    </div>
</template>

<script setup lang="ts">
import { reactive, ref, computed } from 'vue'
import { api } from '@/shared/services/api'
import { API } from '@/shared/api'
import BaseModal from '@/app/components/ui/modal/BaseModal.vue'
import { useConfirm } from '@/app/composables/useConfirm'
import { useToast } from '@/app/composables/useToast'

interface CohortGroup { id: number; name: string; capacity: number; occupancy: number; available: number; shift: string; semester: number; is_full: boolean }
interface RosterStudent { id: number; num_control: string | null; full_name: string; source: string }
interface DerivedSubject { enrollment_id: number; teacher_assignment_id: number; subject_name: string }
interface DerivedStudent { id: number; num_control: string | null; full_name: string; here_count: number; total_count: number; irregular: boolean; subjects: DerivedSubject[] }

const periods    = ref<any[]>([])
const studyPlans = ref<any[]>([])
const modalities = ref<any[]>([])
const filters = reactive<{ collegeAcademicPeriodId: number | null; studyPlanId: number | null; modalityId: number | null; semester: number }>({
    collegeAcademicPeriodId: null, studyPlanId: null, modalityId: null, semester: 1,
})
const canLoad = computed(() => !!filters.collegeAcademicPeriodId && !!filters.studyPlanId && !!filters.modalityId)

const loading = ref(false)
const loaded  = ref(false)
const banner  = ref('')
const groups  = ref<CohortGroup[]>([])
const selectedGroup = ref<CohortGroup | null>(null)

const roster        = ref<RosterStudent[]>([])
const derivedRoster = ref<DerivedStudent[]>([])
const rosterMode    = ref<'block' | 'derived'>('block')
const loadingRoster = ref(false)
const busyStudentId = ref<number | null>(null)
const rosterCount   = computed(() => rosterMode.value === 'block' ? roster.value.length : derivedRoster.value.length)

// Mover
const moveOpen    = ref(false)
const moveStudent = ref<RosterStudent | null>(null)
const moveTarget  = ref<CohortGroup | null>(null)
const moving      = ref(false)
const moveError   = ref('')
const moveTargets = computed(() => groups.value.filter(g => g.id !== selectedGroup.value?.id))
const moveMode    = ref<'block' | 'derived'>('block')
const moveDerived = ref<DerivedStudent | null>(null)
const moveName    = computed(() => moveMode.value === 'block' ? (moveStudent.value?.full_name ?? '') : (moveDerived.value?.full_name ?? ''))

// Mover por detalle (materia por materia) — semestres posteriores
const detailOpen       = ref(false)
const detailStudent    = ref<DerivedStudent | null>(null)
const detailChoices    = ref<Record<number, number | null>>({})
const detailBusy       = ref(false)
const hasDetailChanges = computed(() => Object.values(detailChoices.value).some(v => v !== null))

function percent(g: CohortGroup): number { return g.capacity > 0 ? Math.min(100, Math.round((g.occupancy / g.capacity) * 100)) : 0 }
function barColor(g: CohortGroup): string { return g.is_full ? 'bg-rose-500' : percent(g) >= 85 ? 'bg-amber-500' : 'bg-indigo-500' }
function stateLabel(g: CohortGroup): string { return g.is_full ? 'Lleno' : percent(g) >= 85 ? 'Casi lleno' : 'Abierto' }
function stateColor(g: CohortGroup): string { return g.is_full ? 'text-rose-600' : percent(g) >= 85 ? 'text-amber-600' : 'text-emerald-600' }

async function init(): Promise<void> {
    const [p, sp, m] = await Promise.all([
        api.get(API.SCHOOL_SERVICES_API.collegeAcademicPeriods.list, { params: { per_page: 100 } }).catch(() => ({ data: { items: [] } })),
        api.get(API.SUPERADMIN_API.studyPlans.list, { params: { per_page: 200 } }).catch(() => ({ data: { items: [] } })),
        api.get(API.SCHOOL_SERVICES_API.modalities.list, { params: { per_page: 100 } }).catch(() => ({ data: { items: [] } })),
    ])
    periods.value    = (p.data.items ?? p.data.data ?? []).filter((x: any) => x.status !== 'archived')
    studyPlans.value = (sp.data.items ?? sp.data.data ?? []).filter((x: any) => (x.isActive ?? x.is_active) !== false)
    modalities.value = (m.data.items ?? m.data.data ?? []).filter((x: any) => !!x.status && !!x.campus?.status)
}
init()

async function loadGroups(): Promise<void> {
    if (!canLoad.value) return
    loading.value = true
    banner.value = ''
    selectedGroup.value = null
    roster.value = []
    try {
        const { data } = await api.get(API.SCHOOL_SERVICES_API.studentGroups.cohortGroups, {
            params: {
                college_academic_period_id: filters.collegeAcademicPeriodId,
                study_plan_id:              filters.studyPlanId,
                modality_id:                filters.modalityId,
                semester:                   filters.semester,
            },
        })
        groups.value = data.items ?? []
        loaded.value = true
    } catch (e: any) {
        banner.value = e.response?.data?.message || 'No se pudo cargar la cohorte.'
        loaded.value = false
    } finally {
        loading.value = false
    }
}

async function selectGroup(g: CohortGroup): Promise<void> {
    selectedGroup.value = g
    await loadRoster(g.id)
}

async function loadRoster(groupId: number): Promise<void> {
    loadingRoster.value = true
    roster.value = []
    derivedRoster.value = []
    // 1er semestre = pertenencia explícita (bloque). Posteriores = derivada de materias.
    rosterMode.value = filters.semester === 1 ? 'block' : 'derived'
    try {
        if (rosterMode.value === 'block') {
            const { data } = await api.get(API.SCHOOL_SERVICES_API.studentGroups.studentsInGroup(groupId))
            roster.value = data.items ?? []
        } else {
            const { data } = await api.get(
                API.SCHOOL_SERVICES_API.studentGroups.studentsByEnrollment(groupId, filters.collegeAcademicPeriodId!),
            )
            derivedRoster.value = data.items ?? []
        }
    } finally {
        loadingRoster.value = false
    }
}

async function removeStudent(s: RosterStudent): Promise<void> {
    if (!selectedGroup.value) return
    const ok = await useConfirm().confirm({
        title: 'Sacar del grupo',
        message: `¿Sacar a ${s.full_name} del grupo ${selectedGroup.value.name}?`,
        confirmText: 'Sacar', variant: 'danger',
    })
    if (!ok) return
    busyStudentId.value = s.id
    try {
        await api.delete(API.SCHOOL_SERVICES_API.studentGroups.remove, { data: { student_id: s.id, group_id: selectedGroup.value.id } })
        useToast().success(`${s.full_name} fue sacado del grupo.`)
        await Promise.all([loadRoster(selectedGroup.value.id), loadGroups()])
    } catch (e: any) {
        useToast().error(e.response?.data?.message || 'No se pudo sacar al alumno.')
    } finally {
        busyStudentId.value = null
    }
}

function openMove(s: RosterStudent): void {
    moveMode.value = 'block'
    moveStudent.value = s
    moveTarget.value = null
    moveError.value = ''
    moveOpen.value = true
}

function openMoveDerived(s: DerivedStudent): void {
    moveMode.value = 'derived'
    moveDerived.value = s
    moveTarget.value = null
    moveError.value = ''
    moveOpen.value = true
}

async function confirmMove(): Promise<void> {
    if (!moveTarget.value || !selectedGroup.value) return
    moving.value = true
    moveError.value = ''
    const from = selectedGroup.value, to = moveTarget.value
    try {
        if (moveMode.value === 'block') {
            const s = moveStudent.value
            if (!s) return
            // Asignar PRIMERO al destino (valida cupo/modalidad); si pasa, sacar del origen.
            await api.post(API.SCHOOL_SERVICES_API.studentGroups.assign, { student_id: s.id, group_id: to.id, source: s.source || 'INSCRIPCION' })
            await api.delete(API.SCHOOL_SERVICES_API.studentGroups.remove, { data: { student_id: s.id, group_id: from.id } })
            useToast().success(`${s.full_name} movido de ${from.name} a ${to.name}.`)
        } else {
            const s = moveDerived.value
            if (!s) return
            const { data } = await api.post(API.SCHOOL_SERVICES_API.studentGroups.reassignGroup, {
                student_id: s.id, from_group_id: from.id, to_group_id: to.id,
                college_academic_period_id: filters.collegeAcademicPeriodId,
            })
            const moved = data.moved?.length ?? 0, skipped = data.skipped?.length ?? 0
            if (moved > 0) useToast().success(`${s.full_name}: ${moved} materia(s) movida(s) a ${to.name}${skipped ? `, ${skipped} sin mover` : ''}.`)
            else useToast().error(`No se movió ninguna materia${skipped ? ` — ${data.skipped[0]?.reason ?? ''}` : ' (sin materias en este grupo).'}`)
        }
        moveOpen.value = false
        await Promise.all([loadRoster(from.id), loadGroups()])
    } catch (e: any) {
        moveError.value = e.response?.data?.message || 'No se pudo mover.'
    } finally {
        moving.value = false
    }
}

function openDetail(s: DerivedStudent): void {
    detailStudent.value = s
    const choices: Record<number, number | null> = {}
    s.subjects.forEach(sub => { choices[sub.enrollment_id] = null })
    detailChoices.value = choices
    detailOpen.value = true
}

async function applyDetail(): Promise<void> {
    if (!detailStudent.value || !selectedGroup.value) return
    detailBusy.value = true
    let moved = 0, skipped = 0, errors = 0
    for (const sub of detailStudent.value.subjects) {
        const toGroup = detailChoices.value[sub.enrollment_id]
        if (!toGroup) continue
        try {
            const { data } = await api.post(API.SCHOOL_SERVICES_API.studentGroups.reassignSubject, { enrollment_id: sub.enrollment_id, to_group_id: toGroup })
            moved += data.moved?.length ?? 0
            skipped += data.skipped?.length ?? 0
        } catch { errors++ }
    }
    detailBusy.value = false
    detailOpen.value = false
    const msg = `${moved} materia(s) movida(s)` + (skipped ? `, ${skipped} sin mover` : '') + (errors ? `, ${errors} error(es)` : '')
    if (moved > 0) useToast().success(msg)
    else useToast().error(msg)
    await Promise.all([loadRoster(selectedGroup.value.id), loadGroups()])
}
</script>
