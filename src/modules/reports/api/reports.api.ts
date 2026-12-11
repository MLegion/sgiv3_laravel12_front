import { apiUrl } from '@/shared/api/config'
import type { ApiModule } from '@/shared/api/types'

export default {
    name: 'REPORTS_API',
    api: {
        reports: {
            list:     apiUrl('/reports/reports'),
            byId:     (id: string | number) => apiUrl(`/reports/reports/${id}`),
            byCode:   (code: string) => apiUrl(`/reports/reports/by-code/${code}`),
            create:   apiUrl('/reports/reports'),
            duplicate: (id: string | number) => apiUrl(`/reports/reports/${id}/duplicate`),
            update:   (id: string | number) => apiUrl(`/reports/reports/${id}`),
            delete:   (id: string | number) => apiUrl(`/reports/reports/${id}`),
            template: (id: string | number) => apiUrl(`/reports/reports/${id}/template`),
            // Reusar la plantilla .nofr de otro reporte (sin copiar DAOs/firmantes).
            templatesAvailable: (exclude: string | number) => apiUrl(`/reports/reports/templates/available?exclude=${exclude}`),
            copyTemplateFrom:   (id: string | number) => apiUrl(`/reports/reports/${id}/template/copy-from`),
            // Editor hosted (Nubofi/WOPI): emite access_token y arma la URL hosted.
            editorSession: (id: string | number) => apiUrl(`/wopi/reports/${id}/editor-session`),
            // Render W4: genera el PDF/docx/doc final del reporte .nofr vía Nubofi (server-a-server).
            render:        (id: string | number) => apiUrl(`/wopi/reports/${id}/render`),
            // Miniatura (PNG) del reporte: plantilla sin datos, página 1, cacheada por versión.
            thumbnail:     (id: string | number) => apiUrl(`/wopi/reports/${id}/thumbnail`),
            // Historial de cambios del reporte (.nofr): listar / descargar / restaurar / eliminar.
            versions:         (id: string | number) => apiUrl(`/wopi/reports/${id}/versions`),
            versionDownload:  (id: string | number, v: string | number) => apiUrl(`/wopi/reports/${id}/versions/${v}/download`),
            versionRestore:   (id: string | number, v: string | number) => apiUrl(`/wopi/reports/${id}/versions/${v}/restore`),
            versionDelete:    (id: string | number, v: string | number) => apiUrl(`/wopi/reports/${id}/versions/${v}`),
            nextCode: apiUrl('/reports/reports/next-code'),
            // Layouts (plantillas maestras) para el selector "deriva del layout".
            layouts:  apiUrl('/reports/reports/layouts'),
        },
        daos: {
            list:    apiUrl('/reports/daos'),
            byId:    (id: string | number) => apiUrl(`/reports/daos/${id}`),
            create:  apiUrl('/reports/daos'),
            update:  (id: string | number) => apiUrl(`/reports/daos/${id}`),
            delete:  (id: string | number) => apiUrl(`/reports/daos/${id}`),
            execute: (id: string | number) => apiUrl(`/reports/daos/${id}/execute`),
            dryRun:  apiUrl('/reports/daos/dry-run'),
        },
        schema: {
            get: apiUrl('/reports/schema'),
        },
        // Firmantes del reporte (tabla report_signers; módulo signatures).
        signers: {
            forReport: (id: string | number) => apiUrl(`/signatures/reports/${id}/signers`),
            roles:     apiUrl('/signatures/signer-roles'),
        },
        convertPdf: apiUrl('/reports/convert-pdf'),
    },
} satisfies ApiModule
