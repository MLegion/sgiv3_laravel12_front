import { ref } from 'vue'
// docx-preview y html2pdf.js se cargan con import() dinámico dentro de las
// funciones que los usan (preview/generatePdf): son pesados (~cientos de KB)
// y sólo hacen falta al previsualizar/exportar, no en el bundle inicial.
import { api } from '@/shared/services/api'
import { API } from '@/shared/api'
import { fillDocxTemplate } from '@/modules/reports/services/docxGenerator'
import { resolveImages } from '@/modules/reports/services/imageResolver'
import { applyChartEnhancers } from '@/modules/reports/services/chartEnhancers'
import type { Report } from '@/modules/reports/types/report.type'

export interface GenerateOptions {
    reportId?:   number | string
    reportCode?: string
    params?:     Record<string, unknown>
    filename?:   string
    /**
     * Fuente de contexto alterna: si se provee, se usa EN LUGAR de ejecutar los
     * DAOs vía /daos/execute (que exige rep.dao.execute). Permite que un flujo
     * acotado por otro permiso (p.ej. asesoría) obtenga el contexto desde un
     * endpoint propio. El resto del pipeline (plantilla, scripts) es igual.
     */
    fetchContext?: () => Promise<Record<string, any>>
}

export type ReportUnavailableReason = 'missing' | 'inactive'

export class ReportFormatUnavailableError extends Error {
    readonly notAvailable = true as const
    constructor(
        public readonly code: string,
        public readonly reason: ReportUnavailableReason,
        message: string,
    ) {
        super(message)
        this.name = 'ReportFormatUnavailableError'
    }
}

/**
 * Composable headless para generar reportes desde cualquier parte de la app.
 *
 * Ejecuta DAOs vinculados al reporte con los params dados, llena la plantilla Word
 * con docxtemplater y devuelve un Blob listo. También expone operaciones de alto
 * nivel: descargar DOCX, renderizar preview en un contenedor, imprimir/PDF.
 *
 * Uso:
 *   const { loading, error, generate, download, preview, printPdf } = useReportGenerator()
 *   await download({ reportId: 6, params: { teacher_id: 5 } })
 */
export function useReportGenerator() {
    const loading = ref(false)
    const error   = ref<string | null>(null)

    async function fetchReport(options: GenerateOptions): Promise<Report> {
        if (options.reportCode) {
            try {
                const { data } = await api.get(API.REPORTS_API.reports.byCode(options.reportCode))
                return data as Report
            } catch (e: any) {
                if (e?.response?.status === 404) {
                    const payload = e.response.data ?? {}
                    throw new ReportFormatUnavailableError(
                        payload.code ?? options.reportCode,
                        (payload.reason as ReportUnavailableReason) ?? 'missing',
                        payload.message ?? 'Formato no disponible.',
                    )
                }
                throw e
            }
        }
        if (options.reportId) {
            const { data } = await api.get(API.REPORTS_API.reports.byId(options.reportId))
            return data as Report
        }
        throw new Error('Debe indicar reportId o reportCode.')
    }

    async function runDaos(report: Report, reportId: number | string, params: Record<string, unknown>) {
        const context: Record<string, any> = {}
        for (const d of report.daos ?? []) {
            if (!d.id || !d.varName) continue
            const { data } = await api.post(
                API.REPORTS_API.daos.execute(d.id),
                { params, report_id: reportId },
            )
            const rows = data.data
            context[d.varName] = rows
            // DAO de encabezado (una sola fila): además de exponerlo como `{#var}…{/var}`,
            // aplanamos sus campos a la raíz del contexto para que la plantilla pueda usar
            // `{campo}` directo (la tabla de datos de la SOLICITUD usa {docente}, {periodo},
            // {modalidad}… no {#datos}). Los DAOs de detalle (materias, impartidas) se dejan
            // solo como arreglo para el loop.
            if (Array.isArray(rows) && rows.length === 1 && rows[0] && typeof rows[0] === 'object') {
                Object.assign(context, rows[0])
            }
        }
        return context
    }

    /**
     * Ejecuta el script de cliente del reporte (si tiene) en un sandbox y mezcla
     * sus resultados (images/fields) al contexto. Carga perezosa: el runner
     * (con Chart.js embebido) solo se baja cuando el reporte define un script.
     */
    async function applyClientScript(report: Report, ctx: Record<string, any>): Promise<void> {
        const script = (report as any).clientScript
        if (!script || typeof script !== 'string' || !script.trim()) return
        const { runReportScript } = await import('@/modules/reports/services/sandboxRunner')
        const res = await runReportScript(script, ctx)
        if (res.fields) Object.assign(ctx, res.fields)
        if (res.images) for (const [k, v] of Object.entries(res.images)) ctx[k] = v
    }

    async function fetchTemplate(reportId: number | string): Promise<Blob> {
        const res = await api.get(API.REPORTS_API.reports.template(reportId), { responseType: 'blob' })
        return res.data as Blob
    }

    /** Lee el mensaje de error cuando la respuesta viene como Blob (responseType:'blob'). */
    async function blobErrorMessage(e: any, fallback: string): Promise<string> {
        const data = e?.response?.data
        if (data instanceof Blob) {
            try {
                const parsed = JSON.parse(await data.text())
                if (parsed?.message) return parsed.message
            } catch { /* no era JSON */ }
        }
        return e?.response?.data?.message ?? e?.message ?? fallback
    }

    /**
     * Render W4 (plantillas `.nofr`): el PDF/docx/doc lo produce Nubofi server-a-server.
     * SGIv3 arma el dataset de los DAOs del lado del backend (con el permiso del usuario)
     * y devuelve el documento ya renderizado. Reemplaza al pipeline docxtemplater para los
     * reportes migrados a Nubofi. No ejecuta DAOs ni rellena plantillas en el cliente.
     */
    async function hostRender(
        report: Report,
        params: Record<string, unknown>,
        format: 'pdf' | 'docx' | 'doc',
        filename?: string,
    ): Promise<{ blob: Blob; filename: string; report: Report }> {
        loading.value = true
        error.value   = null
        try {
            const res = await api.post(
                API.REPORTS_API.reports.render(report.id),
                { format, ...params },
                { responseType: 'blob' },
            )
            const name = `${filename ?? report.code ?? report.name ?? 'reporte'}.${format}`
            return { blob: res.data as Blob, filename: name, report }
        } catch (e: any) {
            error.value = await blobErrorMessage(e, 'Error al generar el reporte en Nubofi.')
            throw new Error(error.value)
        } finally {
            loading.value = false
        }
    }

    /** Ejecuta todo el pipeline y devuelve el Blob DOCX ya relleno. */
    async function generate(options: GenerateOptions): Promise<{ blob: Blob; filename: string; report: Report }> {
        loading.value = true
        error.value   = null
        try {
            const report  = await fetchReport(options)
            if (!report.hasTemplate && !report.templatePath) {
                throw new Error('El reporte no tiene plantilla Word asociada.')
            }
            const reportId = report.id
            const context  = options.fetchContext
                ? await options.fetchContext()
                : await runDaos(report, reportId, options.params ?? {})
            await applyChartEnhancers(report, context)
            await applyClientScript(report, context)
            await resolveImages(context)
            const tpl      = await fetchTemplate(reportId)
            const blob     = await fillDocxTemplate(tpl, context)
            const filename = `${options.filename ?? report.code ?? report.name ?? 'reporte'}.docx`
            return { blob, filename, report }
        } catch (e: any) {
            error.value = e?.response?.data?.message ?? e?.message ?? 'Error al generar el reporte.'
            throw e
        } finally {
            loading.value = false
        }
    }

    /** Aplana los DAOs de una sola fila a la raíz (igual que runDaos). */
    function flattenContext(context: Record<string, any>): Record<string, any> {
        const out: Record<string, any> = { ...context }
        for (const v of Object.values(context)) {
            if (Array.isArray(v) && v.length === 1 && v[0] && typeof v[0] === 'object') {
                Object.assign(out, v[0])
            }
        }
        return out
    }

    /**
     * Genera el DOCX a partir de un CONTEXTO ya calculado (sin ejecutar DAOs en el
     * cliente). Útil cuando los datos los sirve un endpoint propio con ownership
     * forzado (p. ej. el oficio de Mi Docencia).
     */
    async function generateFromContext(options: { reportCode?: string; reportId?: number | string; context: Record<string, any>; filename?: string }): Promise<{ blob: Blob; filename: string; report: Report }> {
        loading.value = true
        error.value   = null
        try {
            const report = await fetchReport(options as GenerateOptions)
            if (!report.hasTemplate && !report.templatePath) {
                throw new Error('El reporte no tiene plantilla Word asociada.')
            }
            const ctx  = flattenContext(options.context)
            await applyChartEnhancers(report, ctx)
            await applyClientScript(report, ctx)
            await resolveImages(ctx)
            const tpl  = await fetchTemplate(report.id)
            const blob = await fillDocxTemplate(tpl, ctx)
            const filename = `${options.filename ?? report.code ?? report.name ?? 'reporte'}.docx`
            return { blob, filename, report }
        } catch (e: any) {
            error.value = e?.response?.data?.message ?? e?.message ?? 'Error al generar el reporte.'
            throw e
        } finally {
            loading.value = false
        }
    }

    /** Descarga el DOCX generado desde un contexto dado. */
    async function downloadFromContext(options: { reportCode?: string; reportId?: number | string; context: Record<string, any>; filename?: string }): Promise<void> {
        const { blob, filename } = await generateFromContext(options)
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = filename
        a.click()
        URL.revokeObjectURL(url)
    }

    /** Dispara la descarga de un blob en el navegador. */
    function triggerDownload(blob: Blob, filename: string): void {
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = filename
        a.click()
        URL.revokeObjectURL(url)
    }

    /** Descarga el documento directo. Reportes `.nofr` → render vía Nubofi; resto → DOCX (docxtemplater). */
    async function download(options: GenerateOptions): Promise<void> {
        const report = await fetchReport(options)
        const { blob, filename } = report.templateFormat === 'nofr'
            ? await hostRender(report, options.params ?? {}, 'docx', options.filename)
            : await generate(options)
        triggerDownload(blob, filename)
    }

    /** Renderiza el DOCX como HTML dentro de un contenedor (usando docx-preview). */
    async function preview(options: GenerateOptions, host: HTMLElement): Promise<Blob> {
        const { blob } = await generate(options)
        const { renderAsync } = await import('docx-preview')
        host.innerHTML = ''
        await renderAsync(blob, host, undefined, {
            className:    'docx-preview',
            inWrapper:    true,
            breakPages:   true,
            experimental: true,
            useBase64URL: true,
        })
        return blob
    }

    /** Convierte el DOCX a un PDF Blob client-side (vía html2pdf.js sobre el docx-preview). */
    async function generatePdf(options: GenerateOptions): Promise<{ blob: Blob; filename: string; report: Report }> {
        const { blob: docxBlob, report } = await generate(options)
        const [{ renderAsync }, { default: html2pdf }] = await Promise.all([
            import('docx-preview'),
            // @ts-ignore — html2pdf.js no tiene types oficiales
            import('html2pdf.js'),
        ])
        const host = document.createElement('div')
        host.style.cssText = 'position:absolute;left:-99999px;top:0;width:816px;'  // ~Letter width
        document.body.appendChild(host)
        try {
            await renderAsync(docxBlob, host, undefined, {
                className:    'docx-preview',
                inWrapper:    true,
                breakPages:   true,
                experimental: true,
                useBase64URL: true,
            })
            const pdfBlob: Blob = await html2pdf()
                .set({
                    margin:      [10, 10, 10, 10],
                    filename:    `${options.filename ?? report.code ?? report.name ?? 'reporte'}.pdf`,
                    image:       { type: 'jpeg', quality: 0.98 },
                    html2canvas: { scale: 2, useCORS: true, letterRendering: true },
                    jsPDF:       { unit: 'mm', format: 'letter', orientation: 'portrait' },
                    pagebreak:   { mode: ['css', 'legacy'] },
                } as any)
                .from(host)
                .output('blob')

            const filename = `${options.filename ?? report.code ?? report.name ?? 'reporte'}.pdf`
            return { blob: pdfBlob, filename, report }
        } finally {
            document.body.removeChild(host)
        }
    }

    /** Descarga el PDF directamente. Reportes `.nofr` → render vía Nubofi; resto → PDF client-side. */
    async function downloadPdf(options: GenerateOptions): Promise<void> {
        const report = await fetchReport(options)
        const { blob, filename } = report.templateFormat === 'nofr'
            ? await hostRender(report, options.params ?? {}, 'pdf', options.filename)
            : await generatePdf(options)
        triggerDownload(blob, filename)
    }

    /**
     * Genera el DOCX (cliente) y lo convierte a PDF en el servidor (LibreOffice)
     * para una vista previa PAGINADA fiel. Devuelve el Blob PDF y su nombre.
     * Para usar en un <iframe>: crear un objectURL del blob.
     */
    async function renderPdf(options: GenerateOptions): Promise<{ blob: Blob; filename: string; report: Report }> {
        // Reportes `.nofr`: el PDF lo genera Nubofi directamente (no hay DOCX intermedio).
        const report = await fetchReport(options)
        if (report.templateFormat === 'nofr') {
            return hostRender(report, options.params ?? {}, 'pdf', options.filename)
        }
        const { blob: docxBlob, filename: docxName } = await generate(options)
        const pdf = await convertToPdf(docxBlob, docxName)
        const filename = `${options.filename ?? report.code ?? report.name ?? 'reporte'}.pdf`
        return { blob: pdf, filename, report }
    }

    /**
     * Convierte un Blob DOCX ya generado a PDF (LibreOffice, server-side).
     * Útil para previsualizar en PDF paginado un reporte cuyo formato de
     * descarga es DOCX, sin re-ejecutar los DAOs.
     */
    async function convertToPdf(docxBlob: Blob, docxName: string): Promise<Blob> {
        const form = new FormData()
        form.append('file', docxBlob, docxName)
        const res = await api.post(API.REPORTS_API.convertPdf, form, { responseType: 'blob' })
        return res.data as Blob
    }

    return { loading, error, generate, download, preview, generatePdf, downloadPdf, renderPdf, convertToPdf, generateFromContext, downloadFromContext, hostRender }
}
