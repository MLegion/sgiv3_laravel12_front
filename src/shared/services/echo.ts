/**
 * Configura Laravel Echo apuntando a nuestro servidor Reverb.
 *
 * - El servidor está en {host}:8081 (puerto del WS, expuesto por php84).
 * - El esquema (ws/wss) se decide por el protocolo de la página: si la SPA
 *   se cargó por https, usamos wss para evitar mixed-content.
 * - La autorización de canales privados (ej: `private-users.{id}`) se delega a un
 *   `authorizer` que POSTea a /api/v1/broadcasting/auth con la MISMA instancia axios
 *   `api`: así manda la cookie de sesión (withCredentials), el header `X-XSRF-TOKEN`
 *   (CSRF de Sanctum) y, en transición, el Bearer de localStorage. Antes se usaba
 *   `authEndpoint` + `auth.headers` con sólo Bearer, que bajo Sanctum stateful fallaba
 *   con 419 (sin cookie ni CSRF) en el XHR de pusher-js.
 *
 * Vista: importa este módulo desde main.ts. La configuración se aplica al
 * objeto `window.Echo` y queda accesible desde stores y composables.
 */

import Echo from 'laravel-echo'
import Pusher from 'pusher-js'
import { api } from '@/shared/services/api'

declare global {
    interface Window {
        Pusher: typeof Pusher
        Echo: Echo<'reverb'>
    }
}

window.Pusher = Pusher

const isHttps = typeof window !== 'undefined' && window.location.protocol === 'https:'
const host    = typeof window !== 'undefined' ? window.location.hostname : 'localhost'
// Reverb siempre en :8081. Asume:
//  - Local dev: Vite sirve HTTP plano (mkcert deshabilitado por bug de WS+h2)
//    → ws://host:8081 directo.
//  - Server intranet: HTTP sin TLS → ws://host:8081 directo.
//  - Si más adelante hay HTTPS real (cert público, no mkcert), habrá que
//    proxear Reverb tras nginx con TLS, y aquí cambiar a usar el mismo
//    puerto de la página vía proxy.
const port    = 8081

window.Echo = new Echo({
    broadcaster: 'reverb',
    key:         'sgiv3-dev-key',
    wsHost:      host,
    wsPort:      port,
    wssPort:     port,
    forceTLS:    isHttps,
    enabledTransports: isHttps ? ['wss'] : ['ws'],
    // Autorizador propio: reusa la instancia `api` (withCredentials + X-XSRF-TOKEN +
    // Bearer de transición) para que la autorización de canales privados funcione
    // tanto por cookie de sesión (Sanctum stateful) como por token. Evita el 419 del
    // XHR de pusher-js, que no mandaba cookie ni CSRF.
    authorizer: (channel) => ({
        authorize: (socketId, callback) => {
            api.post('/api/v1/broadcasting/auth', {
                socket_id:    socketId,
                channel_name: channel.name,
            })
                .then(res => callback(null, res.data))
                .catch(err => callback(err instanceof Error ? err : new Error(String(err)), null))
        },
    }),
})

export default window.Echo
