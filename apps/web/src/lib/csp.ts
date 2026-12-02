// language: TypeScript, file: apps/web/src/lib/csp.ts
// Content Security Policy configuration.
// Generates a CSP header with explicit origins for TMDB images and stream providers.

export interface CSPDirectives {
  "default-src": string[];
  "script-src": string[];
  "style-src": string[];
  "img-src": string[];
  "font-src": string[];
  "connect-src": string[];
  "media-src": string[];
  "frame-src": string[];
  "frame-ancestors": string[];
  "base-uri": string[];
  "form-action": string[];
  "object-src": string[];
  "upgrade-insecure-requests": boolean;
}

const BASE_CSP: CSPDirectives = {
  "default-src": ["'self'"],
  "script-src": ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
  "style-src": ["'self'", "'unsafe-inline'"],
  "img-src": ["'self'", "data:", "blob:", "https://image.tmdb.org", "https://s4.anilist.co", "https://media.kitsu.io", "https://artworks.thetvdb.com"],
  "font-src": ["'self'", "data:", "https://fonts.gstatic.com"],
  "connect-src": ["'self'", "https://api.themoviedb.org", "https://graphql.anilist.co", "https://kitsu.io", "https://api.thetvdb.com"],
  "media-src": ["'self'", "blob:", "data:"],
  "frame-src": ["'self'"],
  "frame-ancestors": ["'none'"],
  "base-uri": ["'self'"],
  "form-action": ["'self'"],
  "object-src": ["'none'"],
  "upgrade-insecure-requests": true,
};

export function buildCSP(custom?: Partial<CSPDirectives>): string {
  const merged: CSPDirectives = { ...BASE_CSP, ...custom };
  return Object.entries(merged)
    .map(([key, values]) => {
      if (key === "upgrade-insecure-requests") return values ? "upgrade-insecure-requests" : "";
      return `${key} ${values.join(" ")}`;
    })
    .filter(Boolean)
    .join("; ");
}

export function cspHeader(custom?: Partial<CSPDirectives>): { "Content-Security-Policy": string } {
  return { "Content-Security-Policy": buildCSP(custom) };
}

// Nonce-based CSP for inline scripts (if needed)
export function generateNonce(): string {
  const array = new Uint8Array(16);
  crypto.getRandomValues(array);
  return Buffer.from(array).toString("base64");
}

export function cspWithNonce(nonce: string, custom?: Partial<CSPDirectives>): { "Content-Security-Policy": string } {
  const scriptSrc = BASE_CSP["script-src"].map((s) => (s === "'unsafe-inline'" ? `'nonce-${nonce}'` : s));
  return cspHeader({ ...custom, "script-src": scriptSrc });
}