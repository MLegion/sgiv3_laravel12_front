<template>
    <!--
      Toggle ESTÁNDAR para mostrar/ocultar periodos archivados en los filtros de
      periodo. Inicialmente DESACTIVADO (los archivados se ocultan por default).
      Unifica etiqueta y estilo entre vistas (antes había "Mostrar…" vs "Incluir…").

      Uso con PeriodSelector:   :exclude-statuses="showArchived ? [] : ['archived']"
      Uso con filtro client:    periods.filter(p => showArchived || p.status !== 'archived')
      Uso con backend:          showArchived ? {} : { status_exclude: 'archived' }
    -->
    <label class="inline-flex items-center gap-2 text-[11px] font-semibold text-slate-500 cursor-pointer select-none">
        <input
            type="checkbox"
            :checked="modelValue"
            class="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            @change="$emit('update:modelValue', ($event.target as HTMLInputElement).checked)"
        />
        {{ label }}
    </label>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ modelValue: boolean; label?: string }>(), {
    label: 'Mostrar periodos archivados',
})
defineEmits<{ 'update:modelValue': [value: boolean] }>()
</script>
