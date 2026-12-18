<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { installService, type DbCredentials, type PreflightResult } from '@/modules/installer/services/install.service'
import { markSystemInstalled } from '@/app/router/guards'

const router = useRouter()

const steps = [
    { key: 'requisitos',  label: 'Requisitos' },
    { key: 'token',       label: 'Autorización' },
    { key: 'db',          label: 'Base de datos' },
    { key: 'preparar',    label: 'Preparar' },
    { key: 'institucion', label: 'Institución' },
    { key: 'listo',       label: 'Listo' },
] as const

const step = ref(1)
const busy = ref(false)
const error = ref<string | null>(null)

// Paso 1 — requisitos
const preflight = ref<PreflightResult | null>(null)

// Paso 2 — token
const token = ref('')

// Paso 3 — base de datos
const db = reactive<DbCredentials>({ host: '127.0.0.1', port: '3306', database: '', username: '', password: '' })
const dbTest = ref<{ ok: boolean; message: string; warnings?: Array<{ key: string; value: string; advice: string }> } | null>(null)

// Paso 4 — preparar (bootstrap)
const bootstrapDone = ref(false)
const progress = reactive<{ phase: string; total: number; migrated: number; last: string | null }>({
    phase: '', total: 0, migrated: 0, last: null,
})
const phaseLabel: Record<string, string> = {
    preparing: 'Preparando…',
    migrating: 'Creando la estructura de la base de datos',
    seeding: 'Cargando datos de fábrica (roles, permisos, catálogos, reportes)…',
    done: 'Listo',
}

// Paso 5 — institución
const form = reactive({
    superadmin:  { name: '', email: '', password: '' },
    institution: { name: '', short_name: '' },
    admin:       { name: '', first_surname: '', second_surname: '', email: '', password: '' },
    app:         { name: '', url: '' },
})
const showPw = reactive<Record<string, boolean>>({ super: false, admin: false })

// Foco al encabezado del paso al cambiar (lectores de pantalla / teclado).
const headingRef = ref<HTMLElement | null>(null)
watch(step, () => nextTick(() => headingRef.value?.focus()))

onMounted(() => {
    loadPreflight()
    if (typeof window !== 'undefined') form.app.url = window.location.origin
})

async function loadPreflight() {
    busy.value = true
    error.value = null
    try {
        preflight.value = await installService.preflight()
    } catch (e: any) {
        error.value = describe(e)
    } finally {
        busy.value = false
    }
}

async function probarConexion() {
    busy.value = true
    error.value = null
    dbTest.value = null
    try {
        dbTest.value = await installService.testDb(token.value, { ...db })
    } catch (e: any) {
        error.value = describe(e)
    } finally {
        busy.value = false
    }
}

async function runBootstrap() {
    busy.value = true
    error.value = null
    progress.phase = 'preparing'
    progress.migrated = 0
    progress.last = null

    // Se DISPARA el bootstrap pero NO se espera su respuesta: el avance lo dirige
    // el sondeo de progreso. Así, si el proxy corta la petición larga (504), la
    // instalación sigue server-side (ignore_user_abort) y el wizard igual avanza.
    let fatal: any = null
    installService.bootstrap(token.value, { ...db }).catch((e: any) => {
        const status = e?.response?.status
        // 403/422 = error real (token/credenciales); otros (504/red) → el progreso manda.
        if (status === 400 || status === 403 || status === 422) fatal = e
    })

    const started = Date.now()
    const timer = setInterval(async () => {
        if (fatal) {
            clearInterval(timer); busy.value = false; error.value = describe(fatal); return
        }
        if (Date.now() - started > 60 * 60 * 1000) { // tope 60 min
            clearInterval(timer); busy.value = false; error.value = 'La preparación tardó demasiado. Revisa el servidor.'; return
        }
        try {
            const p = await installService.bootstrapProgress(token.value)
            progress.phase = p.phase; progress.total = p.total; progress.migrated = p.migrated; progress.last = p.last
            if (p.phase === 'done') { clearInterval(timer); busy.value = false; bootstrapDone.value = true }
            else if (p.phase === 'error') { clearInterval(timer); busy.value = false; error.value = 'Falló el arranque (' + (p.message ?? '') + ').' }
        } catch { /* reintenta en el próximo tick */ }
    }, 1200)
}

async function submitInstitution(e: Event) {
    const formEl = e.target as HTMLFormElement
    if (!formEl.checkValidity()) {
        formEl.reportValidity()
        return
    }
    busy.value = true
    error.value = null
    try {
        const res = await installService.institution({
            token: token.value,
            superadmin: { ...form.superadmin },
            institution: { ...form.institution },
            admin: { ...form.admin },
            app: { name: form.app.name || undefined, url: form.app.url || undefined },
        })
        if (!res.ok) {
            error.value = res.message ?? 'No se pudo completar la instalación.'
            return
        }
        markSystemInstalled() // el guard ya no redirige a /install
        step.value = 6
    } catch (e: any) {
        error.value = describe(e)
    } finally {
        busy.value = false
    }
}

const preflightOk = computed(() => preflight.value?.ok === true)
const dbReady = computed(() => !!db.host && !!db.database && !!db.username)

function describe(e: any): string {
    const d = e?.response?.data
    if (d?.errors) return Object.values(d.errors).flat().join(' ')
    return d?.message ?? e?.message ?? 'Error inesperado.'
}

function stepCircleClass(n: number): string {
    if (n < step.value) return 'bg-emerald-500 border-emerald-500 text-white'
    if (n === step.value) return 'border-slate-800 text-slate-800 bg-white'
    return 'border-slate-300 text-slate-400 bg-white'
}
</script>

<template>
    <div class="min-h-screen bg-slate-100 py-10 px-4">
        <div class="max-w-2xl mx-auto">
            <header class="mb-6 text-center">
                <h1 class="text-2xl font-bold text-slate-800">Instalación de SGIv3</h1>
                <p class="text-sm text-slate-500 mt-1">Configura tu institución en unos pasos.</p>
            </header>

            <!-- Stepper -->
            <nav aria-label="Progreso de la instalación" class="mb-6">
                <ol class="flex items-center gap-2">
                    <li v-for="(s, i) in steps" :key="s.key" class="flex items-center gap-2 flex-1">
                        <div class="flex items-center gap-2">
                            <span
                                class="h-7 w-7 shrink-0 rounded-full border flex items-center justify-center text-xs font-semibold"
                                :class="stepCircleClass(i + 1)"
                                :aria-current="i + 1 === step ? 'step' : undefined"
                            >
                                <svg v-if="i + 1 < step" class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                                    <path fill-rule="evenodd" d="M16.7 5.3a1 1 0 010 1.4l-7.5 7.5a1 1 0 01-1.4 0L3.3 9.7a1 1 0 111.4-1.4l3.1 3.1 6.8-6.8a1 1 0 011.4 0z" clip-rule="evenodd" />
                                </svg>
                                <span v-else>{{ i + 1 }}</span>
                            </span>
                            <span class="text-xs font-medium hidden sm:block" :class="i + 1 <= step ? 'text-slate-800' : 'text-slate-400'">{{ s.label }}</span>
                        </div>
                        <div v-if="i < steps.length - 1" class="flex-1 h-px bg-slate-200"></div>
                    </li>
                </ol>
            </nav>

            <div v-if="error" role="alert" class="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {{ error }}
            </div>

            <!-- Paso 1: Requisitos -->
            <section v-if="step === 1" class="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-4">
                <h2 ref="headingRef" tabindex="-1" class="text-lg font-semibold text-slate-800 outline-none">Requisitos del servidor</h2>
                <p v-if="busy" role="status" class="text-sm text-slate-500">Comprobando requisitos…</p>
                <ul v-else-if="preflight" class="divide-y divide-slate-100">
                    <li v-for="c in preflight.checks" :key="c.key" class="py-2 flex items-start gap-3">
                        <span aria-hidden="true" :class="c.ok ? 'text-emerald-600' : (c.required ? 'text-red-600' : 'text-amber-500')">{{ c.ok ? '✓' : (c.required ? '✕' : '!') }}</span>
                        <span class="flex-1">
                            <span class="text-sm font-medium text-slate-800">{{ c.label }}</span>
                            <span class="block text-xs text-slate-500">{{ c.detail }}</span>
                        </span>
                    </li>
                </ul>
                <div class="flex justify-between pt-2">
                    <button type="button" class="px-4 py-2 rounded-lg text-slate-600 hover:bg-slate-100" @click="loadPreflight" :disabled="busy">Revisar de nuevo</button>
                    <button type="button" class="px-5 py-2.5 rounded-lg bg-slate-800 text-white font-medium disabled:opacity-40" :disabled="!preflightOk || busy" @click="step = 2">Continuar</button>
                </div>
            </section>

            <!-- Paso 2: Token -->
            <section v-else-if="step === 2" class="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-4">
                <h2 ref="headingRef" tabindex="-1" class="text-lg font-semibold text-slate-800 outline-none">Token de instalación</h2>
                <p class="text-sm text-slate-600">Por seguridad, la instalación se autoriza con un token que solo puede leerse en el servidor. Ejecuta:</p>
                <pre class="bg-slate-900 text-slate-100 text-xs rounded-lg p-3 overflow-x-auto">php artisan sgi:install:token</pre>
                <div class="field">
                    <label for="install-token">Pega el token aquí</label>
                    <input id="install-token" v-model.trim="token" type="text" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" class="font-mono" />
                </div>
                <div class="flex justify-between pt-2">
                    <button type="button" class="px-4 py-2 rounded-lg text-slate-600 hover:bg-slate-100" @click="step = 1">Atrás</button>
                    <button type="button" class="px-5 py-2.5 rounded-lg bg-slate-800 text-white font-medium disabled:opacity-40" :disabled="token.length < 8" @click="step = 3">Continuar</button>
                </div>
            </section>

            <!-- Paso 3: Base de datos -->
            <section v-else-if="step === 3" class="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-4">
                <h2 ref="headingRef" tabindex="-1" class="text-lg font-semibold text-slate-800 outline-none">Conexión a la base de datos</h2>
                <p class="text-sm text-slate-600">Estas credenciales se escribirán en el <code>.env</code> al preparar la instalación.</p>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div class="field sm:col-span-2">
                        <label for="db-host">Host <span aria-hidden="true">*</span></label>
                        <input id="db-host" v-model.trim="db.host" type="text" autocomplete="off" spellcheck="false" />
                    </div>
                    <div class="field">
                        <label for="db-port">Puerto <span aria-hidden="true">*</span></label>
                        <input id="db-port" v-model.trim="db.port" type="text" inputmode="numeric" autocomplete="off" />
                    </div>
                </div>
                <div class="field">
                    <label for="db-name">Base de datos <span aria-hidden="true">*</span></label>
                    <input id="db-name" v-model.trim="db.database" type="text" autocomplete="off" spellcheck="false" />
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div class="field">
                        <label for="db-user">Usuario <span aria-hidden="true">*</span></label>
                        <input id="db-user" v-model.trim="db.username" type="text" autocomplete="off" spellcheck="false" />
                    </div>
                    <div class="field">
                        <label for="db-pass">Contraseña</label>
                        <input id="db-pass" v-model="db.password" type="password" autocomplete="off" />
                    </div>
                </div>

                <div v-if="dbTest" role="status" class="text-sm rounded-lg px-3 py-2" :class="dbTest.ok ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-red-50 text-red-700 border border-red-200'">
                    {{ dbTest.message }}
                </div>
                <div v-for="w in (dbTest?.warnings ?? [])" :key="w.key" class="text-xs rounded-lg px-3 py-2 bg-amber-50 border border-amber-200 text-amber-800">
                    ⚠️ <code>{{ w.key }}={{ w.value }}</code> — {{ w.advice }}
                </div>

                <div class="flex items-center justify-between pt-2">
                    <button type="button" class="px-4 py-2 rounded-lg text-slate-600 hover:bg-slate-100" @click="step = 2">Atrás</button>
                    <div class="flex items-center gap-2">
                        <button type="button" class="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-40" :disabled="!dbReady || busy" @click="probarConexion">
                            {{ busy ? 'Probando…' : 'Probar conexión' }}
                        </button>
                        <button type="button" class="px-5 py-2.5 rounded-lg bg-slate-800 text-white font-medium disabled:opacity-40" :disabled="!dbReady" @click="step = 4">Continuar</button>
                    </div>
                </div>
            </section>

            <!-- Paso 4: Preparar (bootstrap) -->
            <section v-else-if="step === 4" class="bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-4">
                <h2 ref="headingRef" tabindex="-1" class="text-lg font-semibold text-slate-800 outline-none">Preparar la base de datos</h2>
                <p class="text-sm text-slate-600">Se generará el <code>.env</code> (con APP_KEY y la conexión), se correrán las migraciones y la carga de fábrica.</p>

                <div class="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800">
                    El catálogo geográfico (SEPOMEX, ~157k registros) se importa por separado tras instalar, vía CLI:
                    <code class="block mt-1 bg-amber-100 rounded px-2 py-1">php artisan geo:import &lt;archivo&gt;</code>
                    (no se hace aquí para no exceder el tiempo de la petición web).
                </div>

                <!-- Progreso en vivo -->
                <div v-if="busy || bootstrapDone" role="status" aria-live="polite" class="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2">
                    <p class="text-sm font-medium text-slate-800">{{ phaseLabel[progress.phase] ?? (busy ? 'Trabajando…' : 'Listo') }}</p>
                    <template v-if="progress.phase === 'migrating'">
                        <progress class="w-full h-2 [&::-webkit-progress-bar]:bg-slate-200 [&::-webkit-progress-value]:bg-slate-800" :value="progress.migrated" :max="progress.total || undefined"></progress>
                        <p class="text-xs text-slate-600">Migración {{ progress.migrated }}<span v-if="progress.total"> de {{ progress.total }}</span><span v-if="progress.last"> — <code>{{ progress.last }}</code></span></p>
                    </template>
                    <p v-else-if="progress.phase === 'seeding'" class="text-xs text-slate-600">Esto puede tardar; se están registrando módulos, roles, catálogos y reportes.</p>
                </div>

                <div class="flex justify-between pt-2">
                    <button type="button" class="px-4 py-2 rounded-lg text-slate-600 hover:bg-slate-100" :disabled="busy" @click="step = 3">Atrás</button>
                    <button v-if="!bootstrapDone" type="button" class="px-5 py-2.5 rounded-lg bg-slate-800 text-white font-medium disabled:opacity-40" :disabled="busy" @click="runBootstrap">
                        {{ busy ? 'Ejecutando…' : 'Ejecutar' }}
                    </button>
                    <button v-else type="button" class="px-5 py-2.5 rounded-lg bg-emerald-600 text-white font-medium" @click="step = 5">Continuar</button>
                </div>
            </section>

            <!-- Paso 5: Institución + admin + superadmin -->
            <section v-else-if="step === 5" class="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
                <h2 ref="headingRef" tabindex="-1" class="text-lg font-semibold text-slate-800 outline-none mb-1">Datos de la institución</h2>
                <p class="text-xs text-slate-500 mb-4">Los campos marcados con <span aria-hidden="true">*</span> son obligatorios.</p>

                <form class="space-y-6" novalidate @submit.prevent="submitInstitution">
                    <fieldset class="space-y-3">
                        <legend class="text-sm font-semibold text-slate-700">Institución</legend>
                        <div class="field">
                            <label for="inst-name">Nombre de la institución <span aria-hidden="true">*</span></label>
                            <input id="inst-name" v-model.trim="form.institution.name" type="text" required maxlength="255" autocomplete="organization" />
                        </div>
                        <div class="field">
                            <label for="inst-short">Clave / siglas <span aria-hidden="true">*</span></label>
                            <input id="inst-short" v-model.trim="form.institution.short_name" type="text" required maxlength="50" autocomplete="off" autocapitalize="characters" spellcheck="false" />
                        </div>
                    </fieldset>

                    <fieldset class="space-y-3">
                        <legend class="text-sm font-semibold text-slate-700">Administrador de la institución</legend>
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div class="field">
                                <label for="adm-name">Nombre(s) <span aria-hidden="true">*</span></label>
                                <input id="adm-name" v-model.trim="form.admin.name" type="text" required maxlength="255" autocomplete="given-name" />
                            </div>
                            <div class="field">
                                <label for="adm-first">Apellido paterno <span aria-hidden="true">*</span></label>
                                <input id="adm-first" v-model.trim="form.admin.first_surname" type="text" required maxlength="255" autocomplete="family-name" />
                            </div>
                        </div>
                        <div class="field">
                            <label for="adm-second">Apellido materno</label>
                            <input id="adm-second" v-model.trim="form.admin.second_surname" type="text" maxlength="255" autocomplete="additional-name" />
                        </div>
                        <div class="field">
                            <label for="adm-email">Correo <span aria-hidden="true">*</span></label>
                            <input id="adm-email" v-model.trim="form.admin.email" type="email" required autocomplete="email" autocorrect="off" autocapitalize="none" spellcheck="false" />
                        </div>
                        <div class="field">
                            <label for="adm-pw">Contraseña <span aria-hidden="true">*</span></label>
                            <span id="adm-pw-hint" class="hint">Ocho o más caracteres.</span>
                            <div class="pw-wrap">
                                <input id="adm-pw" v-model="form.admin.password" :type="showPw.admin ? 'text' : 'password'" required minlength="8" autocomplete="new-password" aria-describedby="adm-pw-hint" />
                                <button type="button" class="pw-toggle" :aria-pressed="showPw.admin" aria-label="Mostrar contraseña" @click="showPw.admin = !showPw.admin">{{ showPw.admin ? '🙈' : '👁' }}</button>
                            </div>
                        </div>
                    </fieldset>

                    <fieldset class="space-y-3">
                        <legend class="text-sm font-semibold text-slate-700">Superadministrador (cuenta de plataforma)</legend>
                        <div class="field">
                            <label for="su-name">Nombre <span aria-hidden="true">*</span></label>
                            <input id="su-name" v-model.trim="form.superadmin.name" type="text" required maxlength="255" autocomplete="name" />
                        </div>
                        <div class="field">
                            <label for="su-email">Correo <span aria-hidden="true">*</span></label>
                            <input id="su-email" v-model.trim="form.superadmin.email" type="email" required autocomplete="email" autocorrect="off" autocapitalize="none" spellcheck="false" />
                        </div>
                        <div class="field">
                            <label for="su-pw">Contraseña <span aria-hidden="true">*</span></label>
                            <span id="su-pw-hint" class="hint">Ocho o más caracteres.</span>
                            <div class="pw-wrap">
                                <input id="su-pw" v-model="form.superadmin.password" :type="showPw.super ? 'text' : 'password'" required minlength="8" autocomplete="new-password" aria-describedby="su-pw-hint" />
                                <button type="button" class="pw-toggle" :aria-pressed="showPw.super" aria-label="Mostrar contraseña" @click="showPw.super = !showPw.super">{{ showPw.super ? '🙈' : '👁' }}</button>
                            </div>
                        </div>
                    </fieldset>

                    <fieldset class="space-y-3">
                        <legend class="text-sm font-semibold text-slate-700">Aplicación (opcional)</legend>
                        <div class="field">
                            <label for="app-name">Nombre de la app</label>
                            <input id="app-name" v-model.trim="form.app.name" type="text" maxlength="255" autocomplete="off" />
                        </div>
                        <div class="field">
                            <label for="app-url">URL</label>
                            <input id="app-url" v-model.trim="form.app.url" type="url" maxlength="255" autocomplete="off" spellcheck="false" />
                        </div>
                    </fieldset>

                    <div class="flex justify-between pt-2">
                        <button type="button" class="px-4 py-2 rounded-lg text-slate-600 hover:bg-slate-100" @click="step = 4">Atrás</button>
                        <button type="submit" class="px-5 py-2.5 rounded-lg bg-slate-800 text-white font-medium disabled:opacity-40" :disabled="busy">
                            {{ busy ? 'Instalando…' : 'Instalar' }}
                        </button>
                    </div>
                </form>
            </section>

            <!-- Paso 6: Listo -->
            <section v-else-if="step === 6" class="bg-white rounded-xl shadow-sm border border-slate-200 p-8 text-center space-y-4">
                <div class="text-4xl" aria-hidden="true">🎉</div>
                <h2 ref="headingRef" tabindex="-1" class="text-lg font-semibold text-slate-800 outline-none">¡Instalación completa!</h2>
                <p class="text-sm text-slate-600">Tu institución quedó lista. Inicia sesión con las credenciales que acabas de definir.</p>
                <button type="button" class="px-6 py-2.5 rounded-lg bg-slate-800 text-white font-medium" @click="router.push('/auth/login')">Ir al inicio de sesión</button>
            </section>
        </div>
    </div>
</template>

<style scoped>
.field { display: flex; flex-direction: column; align-items: flex-start; gap: 0.25rem; width: 100%; }
.field label { font-size: 0.875rem; font-weight: 500; color: #334155; }
.field input {
    width: 100%;
    font: inherit;
    font-size: max(1rem, 1em);
    padding: 0.6rem 0.75rem;
    min-height: 44px;
    box-sizing: border-box;
    border: 1px solid #cbd5e1;
    border-radius: 0.5rem;
}
.field input:focus-visible { outline: 2px solid #0b57d0; outline-offset: 1px; }
.hint { font-size: 0.8rem; color: #64748b; }

/* Error solo tras interacción (Baseline 2023): no grita en blanco al cargar. */
.field input:user-invalid { border-color: #d93025; background-color: #fef2f2; }
.field input:user-valid { border-color: #16a34a; }

.pw-wrap { position: relative; width: 100%; }
.pw-wrap input { padding-inline-end: 2.75rem; }
.pw-toggle {
    position: absolute;
    inset-block: 0;
    inset-inline-end: 0.25rem;
    width: 2.25rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: transparent;
    border: 0;
    cursor: pointer;
}
</style>
