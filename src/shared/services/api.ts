import axios from 'axios'

// Resuelve la URL base del API. Si el hostname desde el que se cargó la página
// difiere del hostname configurado en VITE_API_URL (ej: entras desde la IP LAN
// en un celular en lugar del dominio local), usamos el hostname actual para que
// las llamadas no apunten a un host inalcanzable.
function resolveApiBaseUrl(): string {
    const fromEnv = import.meta.env.VITE_API_URL as string | undefined
    if (typeof window === 'undefined') return fromEnv ?? ''

    // Página en HTTPS (ej: vite con basic-ssl en móvil) → URL relativa para
    // que Vite haga proxy al backend HTTP y evitar mixed content.
    if (window.location.protocol === 'https:') return ''

    const pageHost = window.location.hostname
    const apiPort  = '8080'
    const fallback = `${window.location.protocol}//${pageHost}:${apiPort}`

    if (!fromEnv) return fallback
    try {
        const envHost = new URL(fromEnv).hostname
        return envHost === pageHost ? fromEnv : fallback
    } catch {
        return fallback
    }
}

export const api = axios.create({
    baseURL: resolveApiBaseUrl(),
    // [3G] withCredentials: envía/recibe la cookie de sesión httpOnly (auth SPA de
    // Sanctum) y la cookie XSRF-TOKEN, que axios reenvía como header X-XSRF-TOKEN.
    withCredentials: true,
    xsrfCookieName: 'XSRF-TOKEN',
    xsrfHeaderName: 'X-XSRF-TOKEN',
    headers: {
        Accept: 'application/json',
    },
})

/**
 * [3G] Solicita la cookie CSRF de Sanctum. Debe llamarse ANTES del primer
 * request mutante de auth (login) para que el navegador tenga XSRF-TOKEN.
 * Idempotente y barato.
 */
export async function ensureCsrfCookie(): Promise<void> {
    await api.get('/sanctum/csrf-cookie')
}

const MUTATING_METHODS = new Set(['post', 'put', 'patch', 'delete'])
const hasXsrfCookie = (): boolean =>
    typeof document !== 'undefined' &&
    document.cookie.split('; ').some(c => c.startsWith('XSRF-TOKEN='))

api.interceptors.request.use(async config => {
    // [3G] CSRF: antes de CUALQUIER mutación, garantiza la cookie XSRF-TOKEN si aún
    // no existe. Cubre los POST públicos (login/registro/forgot/reset) y el borde de
    // "recargué logueado por token y la primera mutación todavía no tenía cookie".
    // Idempotente y barato: si la cookie ya está, no hace nada; se salta a sí mismo
    // (la propia /sanctum/csrf-cookie) para no recursar.
    const method = (config.method ?? 'get').toLowerCase()
    const url = config.url ?? ''
    if (MUTATING_METHODS.has(method) && !url.includes('/sanctum/csrf-cookie') && !hasXsrfCookie()) {
        await ensureCsrfCookie()
    }

    // [flip] SPA cookie-only: la auth la lleva la cookie de sesión httpOnly (Sanctum
    // stateful) + X-XSRF-TOKEN que axios añade solo. YA NO se manda Bearer ni se lee
    // el token de localStorage (se cerró la superficie XSS→robo-de-token). Los clientes
    // NO-SPA (móvil/externos) siguen por Bearer contra el mismo backend.
    return config
})

/**
 * [flip] 401 handler (cookie-only):
 * - La sesión la valida el backend por cookie. Un 401 = sesión inválida/expirada →
 *   limpiamos el caché local y mandamos a login. Impersonación YA es por sesión
 *   (server-side): al expirar/cerrar, el backend restaura al superadmin; el front
 *   simplemente recarga (/me reflejará quién es). Ya no hay token que restaurar.
 * - 403 USER_DISABLED: expulsión con banner (red de seguridad del middleware).
 * Evita bucles saltando logout/stop-impersonation y rutas /auth.
 */
let handling401 = false

function purgeLocalAuthCache() {
    localStorage.removeItem('user')
    localStorage.removeItem('must_change_password')
    localStorage.removeItem('selected_college')
    localStorage.removeItem('active_college_id')
}

api.interceptors.response.use(
    resp => resp,
    async err => {
        if (!err?.response) throw err
        const status = err.response.status
        const url = err.config?.url || ''

        // 403 USER_DISABLED: red de seguridad si el WS push no llegó. Si YA estamos en
        // /auth/* (usuario deshabilitado intentando login), dejamos pasar para mostrarlo inline.
        if (status === 403 && err.response?.data?.code === 'USER_DISABLED' && !handling401) {
            if (/\/auth\//.test(window.location.pathname)) {
                throw err
            }
            handling401 = true
            purgeLocalAuthCache()
            window.location.assign('/auth/login?reason=disabled')
            return new Promise(() => {})
        }

        // Solo 401, sin recursión, y no sobre logout/stop ni /auth/me (este último lo
        // maneja hydrate() para decidir "no autenticado" sin redirigir/colgar aquí).
        // Tampoco sobre los probes OPCIONALES de integración de examen en línea
        // (sync-status/sync): un 401 ahí degrada la función (oculta el botón), NO
        // debe desloguear al encargado que abre "Cargar Resultados".
        if (status !== 401 || handling401) throw err
        if (/\/(logout|impersonate\/stop|auth\/me|admissions\/exam-online\/sync(-status)?)(\?|$)/.test(url)) throw err

        handling401 = true
        purgeLocalAuthCache()
        if (!/\/auth\//.test(window.location.pathname)) {
            window.location.assign('/auth/login')
            return new Promise(() => {})
        }
        handling401 = false
        throw err
    }
)
