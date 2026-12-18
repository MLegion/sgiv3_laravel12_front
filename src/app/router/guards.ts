import { useAuthStore } from '@/modules/auth/stores/auth.store'
import { useMenuStore} from "@/app/stores/menu.store";
import type { NavigationGuardNext, RouteLocationNormalized } from 'vue-router'
import { api } from '@/shared/services/api'
import { API } from '@/shared/api'
import { installService } from '@/modules/installer/services/install.service'

const PORTAL_PREFIX        = '/admissions/portal'
const VERIFY_EMAIL_ROUTE   = '/admissions/portal/verify-email'
const ONBOARDING_ROUTE     = '/college/onboarding'
const INSTALL_ROUTE        = '/install'

// Estado de instalación cacheado por sesión de SPA (no cambia salvo al terminar
// de instalar, que llama markSystemInstalled).
let systemInstalled: boolean | null = null

/** El wizard lo llama al completar: el guard deja de redirigir a /install. */
export function markSystemInstalled(): void {
    systemInstalled = true
}

async function ensureInstallStatus(): Promise<boolean> {
    if (systemInstalled !== null) return systemInstalled
    try {
        systemInstalled = (await installService.status()).installed
    } catch {
        // Fail-safe: si el estado no se puede leer, NO atrapar a usuarios de un
        // sistema ya en marcha en el instalador.
        systemInstalled = true
    }
    return systemInstalled
}

export async function authGuard(
    to: RouteLocationNormalized,
    _from: RouteLocationNormalized,
    next: NavigationGuardNext
) {
    // 0. Arranque (first-run): si el sistema NO está instalado, el instalador es
    // lo único accesible y NO se corre la hidratación de auth (la DB puede no
    // estar migrada). Si ya está instalado, /install redirige al login.
    const installed = await ensureInstallStatus()
    if (!installed) {
        return to.path === INSTALL_ROUTE ? next() : next(INSTALL_ROUTE)
    }
    if (to.path === INSTALL_ROUTE) {
        return next('/auth/login')
    }

    const auth = useAuthStore()
    const menuStore = useMenuStore()

    // [flip] cookie-only: SIEMPRE hidratar en la 1ª navegación (consulta /auth/me);
    // ya no se condiciona a "si hay token" (si no, sin token nadie quedaría
    // autenticado aunque la cookie de sesión del backend sea válida).
    if (!auth.hydrated) {
        await auth.hydrate()
    }

    const isAuthRoute = to.path.startsWith('/auth')

    // 1. Si la ruta requiere auth y no está autenticado → Login
    if (to.meta.requiresAuth && !auth.isAuthenticated) {
        return next('/auth/login')
    }

    // 2. Autenticado pero NO pasó por splash
    if (auth.isAuthenticated && !isAuthRoute && !menuStore.loaded && to.path !== '/auth/splash') {
        sessionStorage.setItem('post_splash_redirect', to.fullPath)
        return next('/auth/splash')
    }

    // 3. Si el email ya fue marcado como no verificado, bloquear cualquier ruta protegida
    if (
        auth.isAuthenticated &&
        auth.emailVerified === false &&
        to.path !== VERIFY_EMAIL_ROUTE &&
        !isAuthRoute
    ) {
        return next(VERIFY_EMAIL_ROUTE)
    }

    // 4. Verificación de email para rutas del portal (consulta lazy, solo si no se ha hecho antes)
    if (
        auth.isAuthenticated &&
        to.path.startsWith(PORTAL_PREFIX) &&
        to.path !== VERIFY_EMAIL_ROUTE &&
        auth.emailVerified === null
    ) {
        try {
            const { data } = await api.get(API.ADMISSIONS_API.portal.emailStatus)
            auth.emailVerified = data.emailVerified || !data.requiresVerification
        } catch {
            auth.emailVerified = true
        }

        if (auth.emailVerified === false) {
            return next(VERIFY_EMAIL_ROUTE)
        }
    }

    // 5. Si ya verificó y está en la pantalla de verificación, redirigir al portal
    if (
        auth.isAuthenticated &&
        to.path === VERIFY_EMAIL_ROUTE &&
        auth.emailVerified === true
    ) {
        return next('/admissions/portal/personal')
    }

    // 6. Onboarding del colegio (auto-mostrar UNA vez, NO bloqueante): al
    // COLLEGE_ADMIN se le lleva al asistente automáticamente la primera vez
    // (mientras no se haya mostrado), aunque el instalador ya haya capturado
    // datos. No queda atrapado: la página marca "mostrado" al abrirse, así que
    // puede salir sin terminar y relanzarlo luego desde el Centro de Ayuda.
    // Se ignora en rutas de auth y del portal de aspirantes.
    if (
        auth.isAuthenticated &&
        !isAuthRoute &&
        !to.path.startsWith(PORTAL_PREFIX)
    ) {
        const setup = await auth.loadCollegeSetup()

        if (setup.applies && !setup.shown && to.path !== ONBOARDING_ROUTE) {
            return next(ONBOARDING_ROUTE)
        }
        // A quien NO le aplica (no es COLLEGE_ADMIN con colegio) se le bloquea el
        // asistente. El admin SÍ puede abrirlo on-demand para editar o capturar el CCT.
        if (!setup.applies && to.path === ONBOARDING_ROUTE) {
            return next('/')
        }
    }

    next()
}
