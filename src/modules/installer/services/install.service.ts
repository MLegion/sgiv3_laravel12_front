import { api } from '@/shared/services/api'

export interface PreflightCheck {
    key: string
    label: string
    ok: boolean
    detail: string
    required: boolean
}

export interface PreflightResult {
    ok: boolean
    checks: PreflightCheck[]
}

export interface DbCredentials {
    host: string
    port: string | number
    database: string
    username: string
    password: string
}

export interface BootstrapStep {
    ok: boolean
    output: string
}

export interface InstitutionPayload {
    token: string
    superadmin: { name: string; email: string; password: string }
    institution: { name: string; short_name: string }
    admin: { name: string; first_surname: string; second_surname?: string; email: string; password: string }
    app?: { name?: string; url?: string }
}

/**
 * Cliente del instalador de arranque (/api/install/*). Endpoints públicos; las
 * mutaciones van gateadas por el token que el operador lee en el servidor con
 * `php artisan sgi:install:token`. El .env real lo GENERA el instalador: las
 * credenciales de base de datos se capturan aquí y se escriben al .env en el
 * paso de bootstrap.
 */
export const installService = {
    async status(): Promise<{ installed: boolean; info: Record<string, unknown> | null }> {
        const { data } = await api.get('/api/install/status')
        return data
    },

    async preflight(): Promise<PreflightResult> {
        const { data } = await api.get('/api/install/preflight')
        return data
    },

    async testDb(token: string, db: DbCredentials) {
        const { data } = await api.post('/api/install/db/test', { token, db }, { headers: { 'X-Install-Token': token } })
        return data as { ok: boolean; message: string; warnings?: Array<{ key: string; value: string; advice: string }> }
    },

    async bootstrap(token: string, db: DbCredentials) {
        const { data } = await api.post('/api/install/bootstrap', { token, db }, {
            headers: { 'X-Install-Token': token },
            timeout: 0, // migrate+seed puede tardar; sin timeout del cliente
        })
        return data as { ok: boolean; steps: Record<string, BootstrapStep>; message?: string }
    },

    async bootstrapProgress(token: string) {
        const { data } = await api.get('/api/install/bootstrap/progress', { headers: { 'X-Install-Token': token } })
        return data as { phase: string; total: number; migrated: number; last: string | null; message: string | null }
    },

    async institution(payload: InstitutionPayload) {
        const { data } = await api.post('/api/install/institution', payload, {
            headers: { 'X-Install-Token': payload.token },
        })
        return data as { ok: boolean; installed: boolean; college_id: number | null; message?: string }
    },
}
