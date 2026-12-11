<template>
    <div class="space-y-5">
        <!-- Barra superior -->
        <div class="flex items-center justify-between gap-2 flex-wrap">
            <h1 class="text-xl font-semibold text-slate-800 uppercase">Editar Reporte</h1>
            <div class="flex items-center gap-2 flex-wrap">
                <div
                    class="flex items-center gap-2 px-3 py-1.5 border rounded-lg bg-white text-xs"
                    :title="!templateState.hasTemplate ? 'Debes diseñar y guardar la plantilla en el editor antes de activar el reporte.' : ''"
                >
                    <span class="text-slate-500">Estado:</span>
                    <button type="button"
                        aria-label="Cambiar estado activo/inactivo"
                        :disabled="!templateState.hasTemplate"
                        @click="toggleStatus"
                        :class="['relative inline-flex h-5 w-9 items-center rounded-full transition-colors',
                                 form.status ? 'bg-green-500' : 'bg-slate-300',
                                 !templateState.hasTemplate ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer']">
                        <span :class="['inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform shadow',
                                       form.status ? 'translate-x-[18px]' : 'translate-x-0.5']" />
                    </button>
                    <span :class="form.status ? 'text-green-600 font-semibold' : 'text-slate-400'">
                        {{ form.status ? 'Activo' : 'Inactivo' }}
                    </span>
                </div>

                <button type="button"
                    class="flex items-center gap-1.5 px-4 py-1.5 text-sm rounded-lg bg-blue-600 text-white hover:bg-blue-700 font-semibold disabled:opacity-50"
                    :disabled="submitting" @click="() => submit()">
                    <svg v-if="submitting" class="w-3.5 h-3.5 animate-spin" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"/>
                        <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"/>
                    </svg>
                    GUARDAR
                </button>

                <button class="px-3 py-1.5 text-sm border rounded-lg hover:bg-slate-50" @click="router.back()">REGRESAR</button>
            </div>
        </div>

        <p v-if="error" class="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-2">{{ error }}</p>
        <div v-if="!loading && !templateState.hasTemplate" class="flex items-start gap-2 text-sm bg-amber-50 border border-amber-300 rounded-lg px-4 py-3">
            <svg class="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/>
            </svg>
            <div>
                <p class="font-bold text-amber-900">Plantilla requerida</p>
                <p class="text-[12px] text-amber-800">Este reporte no se podrá activar ni generar hasta que diseñes y guardes su plantilla en el editor (panel de la derecha).</p>
            </div>
        </div>

        <div v-if="loading" class="text-center text-slate-400 py-16">Cargando...</div>

        <div v-else class="grid grid-cols-1 xl:grid-cols-3 gap-5">
            <!-- Columna izquierda: metadatos. Se oculta al editar la plantilla para dar
                 todo el ancho al editor de reportes de Nubofi. -->
            <div v-show="!editing" class="space-y-5 xl:col-span-1">
                <div class="bg-white border rounded-xl shadow-sm p-5 space-y-4">
                    <h2 class="text-sm font-black uppercase text-slate-700">Información general</h2>
                    <FormInput label="NOMBRE" v-model="form.name" required />
                    <FormInput label="CÓDIGO" v-model="form.code" />
                    <FormInput label="DESCRIPCIÓN" v-model="form.description" />

                    <div>
                        <label for="re-module" class="block text-xs font-semibold text-slate-500 mb-1 uppercase">Módulo / Proceso</label>
                        <select id="re-module" v-model="form.module"
                            class="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none bg-white">
                            <option v-for="m in REPORT_MODULES" :key="m.value" :value="m.value">{{ m.label }}</option>
                        </select>
                        <p class="text-[11px] text-slate-400 mt-1">Define en qué módulo/proceso aparece el reporte (para el filtro del catálogo).</p>
                    </div>

                    <div class="pt-2 border-t space-y-3">
                        <FormSwitch label="ES PLANTILLA (maestra)" v-model="form.is_layout" />
                        <p class="text-[11px] text-slate-500 leading-snug">
                            Una <strong>plantilla</strong> aporta cabecera, pie, configuración de página y
                            membrete/fondo que otros reportes heredan.
                        </p>

                        <div v-if="!form.is_layout" class="space-y-1">
                            <label for="re-layout" class="text-xs font-medium text-slate-600">DERIVA DE LA PLANTILLA</label>
                            <select id="re-layout" v-model="form.layout_id"
                                class="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
                                <option :value="null">— sin plantilla (documento autónomo) —</option>
                                <option v-for="l in layoutOptions" :key="l.id" :value="l.id">
                                    {{ l.name }}{{ l.code ? ' (' + l.code + ')' : '' }}
                                </option>
                            </select>
                            <p class="text-[10px] text-slate-400">Hereda cabecera/pie/fondo de la plantilla elegida.</p>
                        </div>
                    </div>
                </div>

                <ReportDaoManager
                    :linked="form.daos"
                    :available-daos="availableDaos"
                    @update="onDaosUpdate"
                />

                <ReportSignersManager
                    :linked="form.signers"
                    :role-options="roleOptions"
                    @update="form.signers = $event"
                />
            </div>

            <!-- Columna derecha: plantilla. Ocupa todo el ancho (3 columnas) al editar. -->
            <div :class="editing ? 'xl:col-span-3' : 'xl:col-span-2'">
                <HostedTemplateEditor
                    :report-id="route.params.id as string"
                    @saved="onTemplateSaved"
                    @editing="editing = $event"
                />
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { reactive, ref, onMounted } from 'vue'
import { REPORT_MODULES } from '@/modules/reports/constants/reportModules'
import { useConfirm } from '@/app/composables/useConfirm'
import { useRoute, useRouter } from 'vue-router'
import { api } from '@/shared/services/api'
import { API } from '@/shared/api'
import FormInput from '@/app/components/ui/form/FormInput.vue'
import FormSwitch from '@/app/components/ui/form/FormSwitch.vue'
import HostedTemplateEditor from '@/modules/reports/components/HostedTemplateEditor.vue'
import ReportDaoManager, { type LinkedDao } from '@/modules/reports/components/ReportDaoManager.vue'
import ReportSignersManager, { type LinkedSigner, type SignerRole } from '@/modules/reports/components/ReportSignersManager.vue'
import type { DataAccessObject } from '@/modules/reports/types/dao.type'
import type { Report, ChartSpec } from '@/modules/reports/types/report.type'

const route  = useRoute()
const router = useRouter()

const loading     = ref(true)
const submitting  = ref(false)
const error       = ref<string | null>(null)
const availableDaos = ref<DataAccessObject[]>([])
const roleOptions = ref<SignerRole[]>([])
const layoutOptions = ref<Array<{ id: number; name: string; code: string | null }>>([])

// Edición de la plantilla en curso (lo informa HostedTemplateEditor): al editar se
// ocultan los paneles laterales y el editor de Nubofi ocupa todo el ancho.
const editing = ref(false)

const form = reactive({
    name:        '',
    code:        '',
    description: '',
    module:      'general',
    is_layout:   false,
    layout_id:   null as number | null,
    status:      true,
    daos:        [] as LinkedDao[],
    signers:     [] as LinkedSigner[],
    charts:        [] as ChartSpec[],
    clientScript:  '' as string,
})

const templateState = reactive({
    hasTemplate:          false,
    templateOriginalName: null as string | null,
})

function onTemplateSaved() {
    // El editor hosted (Nubofi) guardó la plantilla .nofr contra SGIv3.
    templateState.hasTemplate = true
}

function toggleStatus() {
    if (!templateState.hasTemplate) return
    form.status = !form.status
}

function onDaosUpdate(updated: LinkedDao[]) {
    form.daos = updated
}

async function loadData() {
    loading.value = true
    try {
        const [reportRes, daosRes, signersRes, rolesRes, layoutsRes] = await Promise.all([
            api.get(API.REPORTS_API.reports.byId(route.params.id as string)),
            api.get(API.REPORTS_API.daos.list + '?per_page=200'),
            api.get(API.REPORTS_API.signers.forReport(route.params.id as string)),
            api.get(API.REPORTS_API.signers.roles),
            api.get(API.REPORTS_API.reports.layouts),
        ])
        // Layouts para el selector (excluye este reporte si él mismo es layout).
        layoutOptions.value = ((layoutsRes.data?.data ?? []) as any[])
            .filter(l => String(l.id) !== String(route.params.id))
        const report: Report = reportRes.data
        const daosPayload = daosRes.data
        availableDaos.value =
            Array.isArray(daosPayload) ? daosPayload
            : Array.isArray(daosPayload?.items) ? daosPayload.items
            : Array.isArray(daosPayload?.data) ? daosPayload.data
            : []
        roleOptions.value = (rolesRes.data?.data ?? []) as SignerRole[]
        form.signers = ((signersRes.data?.data ?? []) as any[]).map(s => ({
            id:               s.id,
            slot:             s.slot,
            avala:            s.avala ?? '',
            role_code:        s.role_code ?? null,
            context:          s.context ?? 'college',
            specific_user_id: s.specific_user_id ?? null,
            is_required:      Boolean(s.is_required),
        }))

        form.name        = report.name
        form.code        = report.code ?? ''
        form.description = report.description ?? ''
        form.module      = report.module ?? 'general'
        form.is_layout   = report.isLayout ?? false
        form.layout_id   = report.layoutId ?? null
        form.status      = report.status
        form.charts       = (report.charts ?? []).map(c => ({ ...c }))
        form.clientScript = report.clientScript ?? ''
        form.daos        = (report.daos ?? []).map(d => ({
            id:          d.id,
            dao_id:      d.id,
            var_name:    d.varName,
            pre_script:  d.preScript  ?? null,
            post_script: d.postScript ?? null,
            output_schema: d.outputSchema ?? null,
        }))
        templateState.hasTemplate          = Boolean(report.hasTemplate ?? report.templatePath)
        templateState.templateOriginalName = report.templateOriginalName ?? null
    } finally {
        loading.value = false
    }
}

async function submit(forceActivate = false) {
    error.value = null
    submitting.value = true
    try {
        await api.put(API.REPORTS_API.reports.update(route.params.id as string), {
            name:        form.name,
            code:        form.code || null,
            description: form.description || null,
            module:      form.module || null,
            is_layout:   form.is_layout,
            // si es layout, no deriva de ninguno
            layout_id:   form.is_layout ? null : form.layout_id,
            status:      form.status,
            force_activate: forceActivate,
            charts:        form.charts,
            client_script: form.clientScript || null,
            daos: form.daos
                .filter(d => d.dao_id && d.var_name)
                .map(d => ({ dao_id: d.dao_id, var_name: d.var_name, pre_script: d.pre_script, post_script: d.post_script, output_schema: d.output_schema ?? null })),
        })

        // Firmantes (sync a report_signers). Solo filas con slot.
        await api.put(API.REPORTS_API.signers.forReport(route.params.id as string), {
            signers: form.signers
                .filter(s => s.slot && s.slot.trim())
                .map(s => ({
                    slot:             s.slot,
                    avala:            s.avala || null,
                    role_code:        s.role_code || null,
                    context:          s.context || 'none',
                    specific_user_id: s.specific_user_id ?? null,
                    is_required:      s.is_required,
                })),
        })
    } catch (e: any) {
        const errors = e?.response?.data?.errors
        if (errors?._conflict && errors?.status) {
            const msg = Array.isArray(errors.status) ? errors.status[0] : errors.status
            if (await useConfirm().confirm({ title: 'Confirmar', message: msg, confirmText: 'Continuar' })) {
                await submit(true)
                return
            }
            error.value = null
            submitting.value = false
            return
        }
        error.value = e?.response?.data?.message ?? errors?.status?.[0] ?? 'Error al guardar.'
    } finally {
        submitting.value = false
    }
}


onMounted(loadData)
</script>
