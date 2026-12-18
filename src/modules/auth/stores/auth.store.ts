import { defineStore } from 'pinia'
import router from '@/app/router'
import type { AuthUser } from "@/shared/types/user";
import {
    loginRequest,
    verifyMfaRequest,
    isMfaChallenge,
    type LoginPayload,
    type LoginResponse,
} from '@/modules/auth/services/auth.service'
import { api, ensureCsrfCookie } from '@/shared/services/api'
import { useMenuStore } from '@/app/stores/menu.store'
import { resolveBrandingByCollegeId } from '@/modules/auth/services/branding.service'
import { useBrandingStore } from '@/modules/auth/stores/branding.store'
import { fetchSetupStatus } from '@/modules/college/services/college-setup.service'

export type ProfileType = 'employee' | 'student' | 'applicant'

export interface ImpersonatorInfo {
    id: number
    name: string
    email: string
}

export const useAuthStore = defineStore('auth', {
    state: () => ({
        // [flip] cookie-only: la AUTH la lleva la cookie de sesión httpOnly. `user`
        // es la fuente de verdad (la confirma /auth/me en hydrate). Se cachea en
        // localStorage SOLO para pintar al instante al recargar; no es credencial.
        user: JSON.parse(localStorage.getItem('user') || 'null') as AuthUser | null,
        dashboard: 'default' as string,
        mustChangePassword: false,
        hydrated: false,
        emailVerified: null as boolean | null, // null = no consultado aún
        profileType: null as ProfileType | null,

        // Onboarding del colegio (asistente bloqueante de configuración inicial).
        // null = no consultado aún; { applies, completed } tras consultarlo.
        collegeSetup: null as { applies: boolean; completed: boolean; shown: boolean } | null,

        // Segundo factor pendiente: si el login primario devuelve un challenge,
        // se guarda aquí y la UI pide el código TOTP antes de emitir el token.
        mfaChallenge: null as string | null,
        mfaExpiresIn: 0,
        mfaCollegeId: null as number | null,

        // Versión de la foto de perfil: al subir una nueva se incrementa para
        // bustear la caché y refrescar el avatar en navbar + perfil a la vez.
        avatarVersion: Date.now(),

        // Impersonación: por SESIÓN server-side. El front sólo refleja el estado que
        // devuelve /auth/me (`impersonator`); no guarda tokens de impersonación.
        impersonator: null as ImpersonatorInfo | null,
        impersonationExpiresAt: null as string | null,
    }),

    getters: {
        isAuthenticated(): boolean {
            return !!this.user
        },
        userName(state) : string {
            return state.user?.name ?? ''
        },
        /** URL del avatar del usuario logueado (con versión para bustear caché). */
        avatarUrl(state): string {
            return `/api/v1/user/profile/avatar?v=${state.avatarVersion}`
        },
        isImpersonating(state): boolean {
            return !!state.impersonator
        },
    },

    actions: {
        /**
         * Login REAL contra backend
         */
        async login(payload: LoginPayload) {
            // [3G] Cookie CSRF antes del login para la auth por sesión de Sanctum.
            await ensureCsrfCookie()
            const response = await loginRequest(payload)

            // 2FA activo: no hay token todavía. Guardamos el challenge y la UI
            // pedirá el código TOTP (verifyMfa lo canjea por el token real).
            if (isMfaChallenge(response)) {
                this.mfaChallenge = response.challenge
                this.mfaExpiresIn = response.expires_in
                this.mfaCollegeId = payload.collegeId ?? null
                return
            }

            this.applySession(response, payload.collegeId)
        },

        /**
         * Canjea el challenge + código (TOTP o recuperación) por el token real.
         * La página de login lo llama en el paso 2.
         */
        async verifyMfa(code: string) {
            if (!this.mfaChallenge) {
                throw new Error('No hay una verificación de dos factores pendiente.')
            }
            const response = await verifyMfaRequest({ challenge: this.mfaChallenge, code })
            this.applySession(response, this.mfaCollegeId)
        },

        /** Cancela el paso de 2FA (volver a la pantalla de usuario/contraseña). */
        cancelMfa() {
            this.mfaChallenge = null
            this.mfaExpiresIn = 0
            this.mfaCollegeId = null
        },

        /** Aplica la sesión emitida (token + user), branding y redirige al splash. */
        applySession(response: LoginResponse, collegeId?: number | null) {
            // [flip] La sesión (cookie httpOnly) ya la estableció el backend en el
            // login; `response.access_token` se ignora (sólo para clientes no-SPA).
            this.user = response.user
            this.mustChangePassword = response.must_change_password
            this.hydrated = true

            localStorage.setItem('user', JSON.stringify(response.user))
            localStorage.setItem('must_change_password', String(response.must_change_password))

            if (collegeId) {
                localStorage.setItem('active_college_id', String(collegeId))
                this.loadAndApplyBranding(collegeId).catch(() => { /* sin tema = OK */ })
            }

            this.cancelMfa()
            router.replace('/auth/splash')
        },

        /**
         * Carga el branding del college activo desde el backend y lo aplica como
         * variables CSS globales (--brand-primary, etc.). Idempotente y silencioso.
         */
        async loadAndApplyBranding(collegeId: number): Promise<void> {
            const resolved = await resolveBrandingByCollegeId(collegeId)
            if (!resolved) return
            useBrandingStore().setResolved(resolved)
        },

        /**
         * Login con Google OAuth (access_token emitido por GIS).
         * El backend valida que el email matchee el dominio Workspace del college.
         */
        async loginWithGoogle(payload: { accessToken: string; collegeId: number }) {
            await ensureCsrfCookie() // [3G]
            const { data } = await api.post('/api/v1/auth/google', {
                access_token: payload.accessToken,
                college_id:   payload.collegeId,
            })

            // 2FA activo también en Google SSO: pedir el código antes del token.
            if (data?.mfa_required) {
                this.mfaChallenge = data.challenge
                this.mfaExpiresIn = data.expires_in
                this.mfaCollegeId = payload.collegeId
                return
            }

            this.applySession({
                access_token: data.access_token,
                user: data.user,
                must_change_password: data.must_change_password ?? false,
            }, payload.collegeId)
        },
        /**
         * Hidrata el estado del usuario al refrescar la página
         * Se ejecuta SOLO desde el router guard
         */
        async hydrate() {
            if (this.hydrated) return

            // [flip] La sesión vive en la cookie httpOnly; la fuente de verdad es
            // /auth/me. Un 401 = no autenticado (el interceptor NO redirige en /me;
            // lo decide el router guard). /me también expone el estado de impersonación.
            try {
                const { data } = await api.get('/api/v1/auth/me')
                this.user = data
                this.mustChangePassword = !!data?.must_change_password
                this.impersonator = (data?.impersonating && data?.impersonator) ? data.impersonator : null
                localStorage.setItem('user', JSON.stringify(data))
            } catch {
                this.user = null
                this.impersonator = null
                this.impersonationExpiresAt = null
                localStorage.removeItem('user')
            } finally {
                this.hydrated = true
            }

            // Branding (lee cache + aplica CSS vars) para navbar/footer reactivos.
            useBrandingStore().hydrate()
        },

        /**
         * [flip] Post-registro de aspirante sin verificación: el backend ya estableció
         * la sesión (cookie); ignoramos el token. Firma conservada por el caller.
         */
        loginWithToken(_token: string, user: AuthUser) {
            this.user = user
            this.mustChangePassword = false
            this.hydrated = true

            localStorage.setItem('user', JSON.stringify(user))
            localStorage.setItem('must_change_password', 'false')

            router.replace('/auth/splash')
        },

        /**
         * Inicia la simulación. La SESIÓN web cambia al usuario simulado server-side
         * (ImpersonationController::start); el front sólo re-hidrata desde /me.
         */
        async startImpersonation(payload: { userId: number }) {
            const { data } = await api.post(`/api/v1/superadmin/impersonate/${payload.userId}`)

            // Re-hidratar: /me devolverá al usuario simulado + el impersonador.
            this.hydrated = false
            this.profileType = null
            await this.hydrate()
            this.impersonationExpiresAt = data?.expires_at ?? null

            const menu = useMenuStore()
            await menu.reload()
            await this.loadProfileType()

            router.replace('/')
        },

        /**
         * Finaliza la simulación: el backend restaura la sesión del superadmin; el
         * front re-hidrata desde /me (vuelve a ser el SA, sin impersonador).
         */
        async stopImpersonation() {
            try {
                await api.post('/api/v1/superadmin/impersonate/stop')
            } catch {
                // continuar con la restauración local igual
            }

            this.hydrated = false
            this.profileType = null
            this.impersonationExpiresAt = null
            await this.hydrate()

            if (!this.user) {
                this.clearSession()
                router.replace('/auth/login')
                return
            }

            const menu = useMenuStore()
            await menu.reload()
            await this.loadProfileType()

            router.replace('/superadmin/impersonate')
        },

        /**
         * Carga (y cachea) el tipo de perfil del usuario autenticado.
         */
        /** Refresca el avatar en toda la app (navbar + perfil) tras cambiar la foto. */
        bumpAvatar() {
            this.avatarVersion++
        },

        async loadProfileType(): Promise<ProfileType | null> {
            if (this.profileType) return this.profileType
            if (!this.user) return null
            try {
                const { data } = await api.get('/api/v1/user/profile')
                this.profileType = data.type as ProfileType
                return this.profileType
            } catch {
                return null
            }
        },

        /**
         * Consulta (una sola vez, salvo force) el estado del onboarding del
         * colegio. Ante cualquier fallo no bloquea la navegación.
         */
        async loadCollegeSetup(force = false): Promise<{ applies: boolean; completed: boolean; shown: boolean }> {
            if (this.collegeSetup && !force) return this.collegeSetup
            try {
                this.collegeSetup = await fetchSetupStatus()
            } catch {
                this.collegeSetup = { applies: false, completed: true, shown: true }
            }
            return this.collegeSetup
        },

        /** Marca el onboarding como terminado (tras finalizar el asistente). */
        markCollegeSetupCompleted() {
            this.collegeSetup = { applies: true, completed: true, shown: true }
        },

        /**
         * Marca en cache que el asistente ya se auto-mostró una vez, para que el
         * guard no vuelva a forzarlo en esta sesión (el backend lo persiste aparte).
         */
        markCollegeSetupShown() {
            if (this.collegeSetup) {
                this.collegeSetup = { ...this.collegeSetup, shown: true }
            }
        },

        /**
         * Limpia TODO el estado de sesión
         */
        clearSession() {
            this.user = null
            this.dashboard = 'default'
            this.mustChangePassword = false
            this.hydrated = false
            this.profileType = null
            this.impersonator = null
            this.impersonationExpiresAt = null
            this.mfaChallenge = null
            this.mfaExpiresIn = 0
            this.mfaCollegeId = null
            this.collegeSetup = null

            // Limpia caché local + restos de claves token/impersonación de versiones
            // previas (ya no se usan en cookie-only, pero las purgamos por si existen).
            localStorage.removeItem('token')
            localStorage.removeItem('user')
            localStorage.removeItem('must_change_password')
            localStorage.removeItem('logout')
            localStorage.removeItem('impersonator_token')
            localStorage.removeItem('impersonator_user')
            localStorage.removeItem('impersonator_info')
            localStorage.removeItem('impersonation_expires_at')
            localStorage.removeItem('active_college_id')
            useBrandingStore().clear()
        },

        /**
         * Logout formal. [flip] Invalida la SESIÓN server-side (cookie httpOnly): con
         * cookie-only, limpiar localStorage NO cierra la sesión del backend.
         */
        async logout() {
            // Recuerda el plantel actual (si hay branding de college) para volver a
            // SU login tras el splash de cierre. Superadmin no tiene branding de
            // college → queda null → login genérico.
            const sn = useBrandingStore().college?.short_name ?? null
            if (sn) sessionStorage.setItem('post_logout_login', sn)
            else sessionStorage.removeItem('post_logout_login')

            try { await api.post('/api/v1/auth/logout') } catch { /* limpiamos y salimos igual */ }

            this.clearSession()
            router.replace('/auth/logout')
        },

        /**
         * Logout forzado por una acción externa (admin deshabilitó la cuenta,
         * 403 USER_DISABLED del middleware, etc.). No hace POST al backend
         * porque el token ya fue revocado server-side; solo limpia local y
         * manda al login con un query reason para que la página muestre un
         * banner explicativo.
         */
        forceLogout(reason: 'disabled' | string, message?: string | null) {
            const sn = useBrandingStore().college?.short_name ?? null
            this.clearSession()
            router.replace({
                path:  sn ? `/auth/login/${encodeURIComponent(sn)}` : '/auth/login',
                query: {
                    reason,
                    ...(message ? { msg: message } : {}),
                },
            })
        },
    },
})
