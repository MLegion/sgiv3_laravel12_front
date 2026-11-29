<template>
    <div class="border rounded-xl bg-white shadow-sm overflow-hidden">
        <div class="px-5 py-3 bg-slate-50 border-b flex items-center justify-between">
            <div class="flex items-center gap-2">
                <svg class="w-5 h-5 text-slate-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"/>
                </svg>
                <h3 class="text-sm font-black uppercase text-slate-800">Firmantes</h3>
            </div>
            <span class="text-[10px] uppercase font-semibold text-slate-500">
                Cada firma se coloca en la plantilla por su <code class="text-slate-800 font-mono">slot</code>
            </span>
        </div>

        <div class="p-4 space-y-3">
            <p class="text-[11px] text-slate-500 leading-snug">
                Define quién firma el reporte. El <strong>slot</strong> identifica cada firma en la
                plantilla (rúbrica + QR) y en el dataset (<code class="font-mono">firma_&lt;slot&gt;</code>).
                Si no hay firmantes, el reporte no requiere firma.
            </p>

            <div v-if="linked.length === 0" class="py-6 text-center text-[12px] text-slate-400 italic border border-dashed rounded-lg">
                Sin firmantes. Agrega uno si el reporte debe ir firmado.
            </div>

            <div v-for="(item, idx) in linked" :key="idx" class="border rounded-lg bg-slate-50 p-3 space-y-2">
                <div class="flex items-start gap-2">
                    <div class="flex-1 grid grid-cols-1 md:grid-cols-2 gap-2">
                        <input
                            :value="item.slot"
                            type="text"
                            placeholder="slot (ej: director)"
                            class="w-full px-2 py-1.5 text-xs font-mono rounded border border-slate-300 focus:outline-none focus:ring-1 focus:ring-blue-500"
                            @input="updateField(idx, 'slot', normalizeSlot(($event.target as HTMLInputElement).value))"
                        />
                        <input
                            :value="item.avala"
                            type="text"
                            placeholder="Qué avala (ej: Autoriza)"
                            class="w-full px-2 py-1.5 text-xs rounded border border-slate-300 focus:outline-none focus:ring-1 focus:ring-blue-500"
                            @input="updateField(idx, 'avala', ($event.target as HTMLInputElement).value)"
                        />
                    </div>
                    <button aria-label="Quitar firmante" type="button" class="p-1.5 text-red-400 hover:text-red-600" @click="remove(idx)" title="Quitar firmante">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="w-4 h-4">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12"/>
                        </svg>
                    </button>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
                    <div class="space-y-1">
                        <label class="text-[10px] uppercase font-bold text-slate-500">Rol que firma</label>
                        <select
                            :value="item.role_code ?? ''"
                            class="w-full px-2 py-1.5 text-xs rounded border border-slate-300 bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                            @change="updateField(idx, 'role_code', ($event.target as HTMLSelectElement).value || null)"
                        >
                            <option value="">— seleccionar rol —</option>
                            <option v-for="r in roleOptions" :key="r.code" :value="r.code">{{ r.name }}</option>
                        </select>
                    </div>
                    <div class="space-y-1">
                        <label class="text-[10px] uppercase font-bold text-slate-500">Alcance del rol</label>
                        <select
                            :value="item.context"
                            class="w-full px-2 py-1.5 text-xs rounded border border-slate-300 bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                            @change="updateField(idx, 'context', ($event.target as HTMLSelectElement).value)"
                        >
                            <option value="none">Cualquiera con el rol</option>
                            <option value="career">Con el rol en la carrera</option>
                            <option value="college">Con el rol en el plantel</option>
                        </select>
                    </div>
                </div>

                <label class="flex items-center gap-2 text-[11px] font-semibold text-slate-600">
                    <input type="checkbox" :checked="item.is_required" @change="updateField(idx, 'is_required', ($event.target as HTMLInputElement).checked)" />
                    Firma obligatoria (bloquea emitir hasta firmar)
                </label>
            </div>

            <button
                type="button"
                class="w-full py-2 text-xs border border-dashed border-slate-300 rounded-lg text-slate-500 hover:border-blue-400 hover:text-blue-600"
                @click="add"
            >
                + AGREGAR FIRMANTE
            </button>
        </div>
    </div>
</template>

<script setup lang="ts">
export interface SignerRole {
    code: string
    name: string
}

export interface LinkedSigner {
    id?:               number
    slot:              string
    avala:             string | null
    role_code:         string | null
    context:           'none' | 'career' | 'college'
    specific_user_id?: number | null
    is_required:       boolean
}

const props = defineProps<{
    linked:      LinkedSigner[]
    roleOptions: SignerRole[]
}>()

const emit = defineEmits<{
    (e: 'update', linked: LinkedSigner[]): void
}>()

/** slot estable: minúsculas, alfanumérico + guion bajo. */
function normalizeSlot(v: string): string {
    return v.toLowerCase().replace(/[^a-z0-9_]/g, '_').replace(/_+/g, '_')
}

function add() {
    emit('update', [...props.linked, { slot: '', avala: '', role_code: null, context: 'college', is_required: true }])
}

function remove(idx: number) {
    const next = [...props.linked]
    next.splice(idx, 1)
    emit('update', next)
}

function updateField(idx: number, key: keyof LinkedSigner, value: any) {
    emit('update', props.linked.map((l, i) => i === idx ? { ...l, [key]: value } : l))
}
</script>
