<template>
    <div class="max-w-5xl space-y-6">
        <div>
            <h1 class="text-xl font-semibold text-slate-800">INSCRIPCIÓN DE NUEVO INGRESO</h1>
            <p class="text-sm text-slate-500 mt-1">
                Continúa el proceso donde Admisiones lo dejó: convierte al aspirante <strong>admitido</strong> en <strong>alumno</strong> (con número de control) y asígnalo a su grupo de primer semestre.
            </p>
        </div>

        <!-- Rail de 2 etapas -->
        <div class="bg-white border rounded-xl shadow-sm p-5">
            <h3 class="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-4">El proceso de inscripción · 2 etapas</h3>
            <div class="flex items-center gap-3 text-sm">
                <div class="flex items-center gap-2">
                    <span class="w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-bold">1</span>
                    <span class="font-semibold text-slate-700">Inscribir admitidos → alumnos</span>
                </div>
                <div class="flex-1 h-0.5 bg-slate-200"></div>
                <div class="flex items-center gap-2">
                    <span class="w-7 h-7 rounded-full bg-slate-200 text-slate-500 flex items-center justify-center text-xs font-bold">2</span>
                    <span class="font-semibold text-slate-500">Asignar a grupos</span>
                </div>
            </div>
        </div>

        <!-- Tarjetas -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <RouterLink
                to="/school-services/admitted-applicants/wizard"
                class="block rounded-xl border border-amber-200 bg-amber-50 p-4 transition hover:shadow-sm"
            >
                <p class="text-3xl font-bold tabular-nums text-amber-700">{{ fmt(admitted) }}</p>
                <p class="text-xs mt-1 text-slate-500 flex items-center gap-1.5">
                    Admitidos por inscribir
                    <span class="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">viene de Admisión</span>
                </p>
                <p class="text-xs font-semibold mt-2 text-amber-700">Inscribir ahora →</p>
            </RouterLink>

            <RouterLink
                to="/school-services/group-assignment"
                class="block rounded-xl border border-slate-200 bg-white p-4 transition hover:shadow-sm"
            >
                <p class="text-3xl font-bold tabular-nums text-slate-800">{{ fmt(withoutGroup) }}</p>
                <p class="text-xs mt-1 text-slate-500">Alumnos inscritos sin grupo</p>
                <p class="text-xs font-semibold mt-2 text-blue-600">Asignar a grupos →</p>
            </RouterLink>

            <RouterLink
                to="/school-services/group-assignment"
                class="block rounded-xl border border-slate-200 bg-white p-4 transition hover:shadow-sm"
            >
                <p class="text-base font-semibold text-slate-700 mt-1">Alumnos por grupo</p>
                <p class="text-xs mt-1 text-slate-500">Consulta quién está en cada grupo, mueve o saca alumnos.</p>
                <p class="text-xs font-semibold mt-2 text-blue-600">Ver grupos →</p>
            </RouterLink>
        </div>

        <!-- Nota del flujo -->
        <div class="rounded-xl border border-slate-200 bg-slate-50 border-l-4 border-l-blue-500 p-4 text-sm text-slate-600">
            <strong class="text-slate-700">Cómo funciona:</strong>
            la <strong>Inscripción asistida</strong> toma a los aspirantes admitidos, les fija carrera/modalidad y los convierte en alumnos (todo-o-nada). Después, en <strong>Asignación de nuevo ingreso</strong>, los acomodas en los grupos de primer semestre.
        </div>
    </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { api } from '@/shared/services/api'
import { API } from '@/shared/api'

const admitted     = ref<number | null>(null)
const withoutGroup = ref<number | null>(null)

function fmt(v: number | null): string { return v === null || v === undefined ? '—' : String(v) }

async function load(): Promise<void> {
    // Admitidos por inscribir: todos los admitidos del college (no requiere periodo).
    try {
        const { data } = await api.get(API.SCHOOL_SERVICES_API.admittedApplicants.ids)
        admitted.value = data?.total ?? null
    } catch { /* sin permiso: deja '—' */ }

    // Inscritos sin grupo: requiere el periodo de ingreso vigente → lo resolvemos
    // tomando el periodo del college más reciente.
    try {
        const { data: periods } = await api.get(
            `${API.SCHOOL_SERVICES_API.collegeAcademicPeriods.list}?order_by=actual_start_date&order_dir=desc&per_page=1`,
        )
        const list = Array.isArray(periods) ? periods : (periods?.data ?? periods?.items ?? [])
        const entryPeriodId = list[0]?.academicPeriodId ?? list[0]?.academic_period_id ?? null
        if (entryPeriodId) {
            const { data } = await api.get(
                `${API.SCHOOL_SERVICES_API.studentGroups.pendingStudents}?entry_period_id=${entryPeriodId}&only_unassigned=true`,
            )
            withoutGroup.value = data?.total ?? null
        }
    } catch { /* noop: deja '—' */ }
}

onMounted(load)
</script>
