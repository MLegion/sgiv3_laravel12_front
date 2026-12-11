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

    // Transición: mientras exista token en localStorage se sigue mandando Bearer
    // (compat con impersonación y clientes por token). Con la cookie de sesión
    // activa, Sanctum prioriza la sesión; el token queda como respaldo hasta el
    // "flip" final (ver docs/auth-cookie-migration.md).
    const token = localStorage.getItem('token')
    if (token) {
        config.headers.Authorization = `Bearer ${token}`
    }
    return config
})

/**
 * 401 handler robusto:
 * - Si estamos dentro de una simulación y el token simulado expira:
 *   restauramos el impersonator_token (del superadmin) y redirigimos a su panel.
 *   Si el backend rechaza también el impersonator_token (ya caducó), hacemos logout completo.
 * - Si no hay simulación, limpia sesión y lleva a login.
 *
 * Evita bucles saltando el interceptor para el endpoint de logout/stop-impersonation.
 */
let handling401 = false

api.interceptors.response.use(
    resp => resp,
    async err => {
        if (!err?.response) throw err
        const status = err.response.status
        const url = err.config?.url || ''

        // 403 USER_DISABLED: red de seguridad si el WS push no llegó. El
        // middleware EnsureUserNotDisabled bloqueó la request → expulsar al
        // login con banner. Si YA estamos en /auth/* (caso: usuario
        // deshabilitado intentando login), dejamos pasar la excepción para
        // que la página la muestre inline sin nukear localStorage.
        if (status === 403 && err.response?.data?.code === 'USER_DISABLED' && !handling401) {
            if (/\/auth\//.test(window.location.pathname)) {
                throw err
            }
            handling401 = true
            localStorage.removeItem('token')
            localStorage.removeItem('user')
            localStorage.removeItem('must_change_password')
            localStorage.removeItem('selected_college')
            // Sin razón en la URL — solo el flag para mostrar el banner.
            window.location.assign('/auth/login?reason=disabled')
            return new Promise(() => {})
        }

        // Solo actuamos en 401 y evitamos recursión
        if (status !== 401 || handling401) throw err
        // No re-procesar el propio stop/logout
        if (/\/(logout|impersonate\/stop)(\?|$)/.test(url)) throw err

        handling401 = true
        try {
            const impToken = localStorage.getItem('impersonator_token')
            const impUser  = localStorage.getItem('impersonator_user')

            if (impToken && impUser) {
                // Estaba en simulación → restaurar sesión original
                localStorage.setItem('token', impToken)
                localStorage.setItem('user', impUser)
                localStorage.setItem('must_change_password', 'false')
                localStorage.removeItem('impersonator_token')
                localStorage.removeItem('impersonator_user')
                localStorage.removeItem('impersonator_info')
                localStorage.removeItem('impersonation_expires_at')

                // Forzar recarga para reiniciar stores con el token válido
                window.location.assign('/superadmin/impersonate')
                return new Promise(() => {})  // nunca resuelve, se recarga página
            }

            // Sin impersonación → logout completo
            localStorage.removeItem('token')
            localStorage.removeItem('user')
            localStorage.removeItem('must_change_password')
            localStorage.removeItem('selected_college')

            // Evita redirigir si ya estamos en login
            if (!/\/auth\//.test(window.location.pathname)) {
                window.location.assign('/auth/login')
                return new Promise(() => {})
            }
        } finally {
            // dejamos handling401=true permanentemente si hubo redirect;
            // se resetea naturalmente al recargar. Si llegamos acá sin redirect,
            // reset manual:
            handling401 = false
        }

        throw err
    }
)
