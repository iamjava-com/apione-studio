import type { FastifyHelmetOptions } from '@fastify/helmet';

/** Where the app's own scripts may connect: itself, and the blobs and data URLs it makes. */
const SELF_CONNECT = ["'self'", 'data:', 'blob:'];
/** The /docs reference page runs Scalar, whose "try it" sends the request to whatever server the
 *  spec declares. Only that page gets it. */
export const ANY_CONNECT = ['*', 'data:', 'blob:'];

/**
 * Baseline security headers for everything the instance serves. A route that passes its own
 * helmet options replaces these whole, so it builds them here too.
 *
 * The directives are spelled out rather than layered on helmet's defaults, because
 * `upgrade-insecure-requests` breaks a self-hosted instance reached over plain http on a LAN.
 *
 * `style-src` needs 'unsafe-inline': Monaco and Scalar both build stylesheets at runtime and
 * support no nonce. Scripts do not — the bundle contains no eval or Function constructor — so the
 * loosening stays with styles, where it costs least.
 *
 * /mock overrides this with something far stricter; see routes/mock.ts.
 */
export function helmetOptions(connectSrc: string[] = SELF_CONNECT): FastifyHelmetOptions {
  return {
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        'default-src': ["'self'"],
        'script-src': ["'self'"],
        'style-src': ["'self'", "'unsafe-inline'"],
        'img-src': ["'self'", 'data:', 'blob:', 'https:'], // a spec may point its logo anywhere
        'font-src': ["'self'", 'data:'],
        'worker-src': ["'self'", 'blob:'], // Monaco's language workers
        'connect-src': connectSrc,
        'object-src': ["'none'"],
        'base-uri': ["'none'"],
        'frame-ancestors': ["'none'"],
        'form-action': ["'self'"],
      },
    },
    // Would make the app's own assets require CORP headers for no gain on a single origin.
    crossOriginEmbedderPolicy: false,
  };
}
