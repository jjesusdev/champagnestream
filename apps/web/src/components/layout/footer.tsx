import Link from "next/link";

const FOOTER_LINKS = {
  product: [
    { label: "Movies", href: "/movies" },
    { label: "TV Shows", href: "/shows" },
    { label: "Anime", href: "/anime" },
    { label: "Live TV", href: "/live-tv" },
    { label: "Search", href: "/search" },
  ],
  company: [
    { label: "About", href: "/about" },
    { label: "Blog", href: "/blog" },
    { label: "Careers", href: "/careers" },
    { label: "Press", href: "/press" },
    { label: "Contact", href: "/contact" },
  ],
  legal: [
    { label: "Privacy Policy", href: "/privacy" },
    { label: "Terms of Service", href: "/terms" },
    { label: "DMCA", href: "/dmca" },
    { label: "Cookie Policy", href: "/cookies" },
  ],
  support: [
    { label: "Help Center", href: "/help" },
    { label: "Community", href: "/community" },
    { label: "API Docs", href: "/api-docs" },
    { label: "Status", href: "/status" },
  ],
};

const SOCIAL_LINKS = [
  { label: "GitHub", href: "https://github.com", icon: "github" },
  { label: "Discord", href: "https://discord.com", icon: "discord" },
  { label: "Twitter", href: "https://twitter.com", icon: "twitter" },
  { label: "Reddit", href: "https://reddit.com", icon: "reddit" },
];

export function Footer() {
  return (
    <footer className="border-t border-watched-border bg-watched-dark/50">
      <div className="max-w-7xl mx-auto px-4 md:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-8 mb-12">
          <div className="col-span-2 lg:col-span-1">
            <Link href="/home" className="flex items-center gap-2 mb-4" aria-label="watched home">
              <div className="w-10 h-10 rounded-lg bg-watched-red flex items-center justify-center">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
              </div>
              <span className="font-display text-xl font-bold text-white">watched</span>
            </Link>
            <p className="text-sm text-white/50 max-w-xs mb-6">
              Movies, Shows, Anime, Live TV ready to be watched. Your personal streaming hub.
            </p>
            <div className="flex items-center gap-4">
              {SOCIAL_LINKS.map((social) => (
                <a
                  key={social.label}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-9 h-9 rounded-lg bg-watched-card border border-watched-border flex items-center justify-center text-white/60 hover:text-white hover:border-watched-red/50 hover:bg-white/5 transition-colors"
                  aria-label={social.label}
                >
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                    {social.icon === "github" && (
                      <path d="M12 0C5.374 0 0 5.373 0 12c0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.579v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0112 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z" />
                    )}
                    {social.icon === "discord" && (
                      <path d="M20.317 4.37a19.791 19.791 0 00-4.885-1.515.074.074 0 00-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 00-5.067 0 12.64 12.64 0 00-.617-1.25.077.077 0 00-.079-.037A19.736 19.736 0 003.675 4.37a.07.07 0 00-.032.027C.533 9.046-.32 13.58.099 18.057a.083.083 0 00.031.057 19.9 19.9 0 005.992 3.03.078.078 0 00.084-.028 14.09 14.09 0 001.226-1.994.076.076 0 00-.041-.106 13.107 13.107 0 01-1.872-.892.077.077 0 01-.007-.128 10.2 10.2 0 00.372-.292.074.074 0 01.077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 01.078.01c.12.098.246.2.373.292a.077.077 0 01-.006.127 12.299 12.299 0 01-1.873.892.077.077 0 00-.041.107c.36.645.707 1.255 1.227 1.994a.076.076 0 00.084.028 19.839 19.839 0 006.002-3.03.077.077 0 00.032-.054c.44-4.665-.41-9.196-3.549-13.66a.061.061 0 00-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
                    )}
                    {social.icon === "twitter" && (
                      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 9.24h-3.308l-7.227-8.26-8.502 9.24h-3.308l7.227-8.26L.827 2.25h3.308l7.227 8.26 8.502-9.24h3.308l-7.227 8.26L23.173 2.25h-3.308l-7.227 8.26L14.672 2.25h-3.308l7.227 8.26L10.827 2.25h3.308z" />
                    )}
                    {social.icon === "reddit" && (
                      <path d="M20.085 6.204a26.768 26.768 0 01-5.334.124 14.567 14.567 0 00-1.581-.3c-.554 0-1.017.234-1.293.604-.748 1.002-1.004 2.342-.853 3.649.089.765.72 1.364 1.435 1.433.16.016.32.024.48.024.16 0 .32-.008.48-.024.715-.068 1.346-.668 1.435-1.434.15-1.307-.106-2.647-.854-3.649-.276-.37-.739-.604-1.293-.604a14.566 14.566 0 00-1.58.3c-1.406-.067-2.795-.12-4.186-.12s-2.78.053-4.185.12a14.566 14.566 0 00-1.581-.3c-.554 0-1.017.234-1.293.604-.748 1.002-1.005 2.342-.853 3.649.089.765.72 1.364 1.435 1.433.16.016.32.024.48.024.16 0 .32-.008.48-.024.716-.068 1.347-.667 1.436-1.434.151-1.307-.106-2.647-.855-3.649a6.055 6.055 0 01-1.294-.604 26.393 26.393 0 01-5.335-.124A2.5 2.5 0 00.084 13.54a2.5 2.5 0 002.49 2.502c2.862 0 5.102-1.239 6.457-3.217a56.318 56.318 0 00.827-.928 1.195 1.195 0 00.3-.499v-.621c0-.611.268-1.182.699-1.58.413-.38.918-.6.15-.6.256 0 .503-.063.74-.189a46.408 46.408 0 012.424-.871c1.595-.363 3.267-.525 4.96-.525s3.365.163 4.96.525c.68.18 1.36.386 2.045.612.44.125.685.311.74.189.43.398.699.97.699 1.58v.621c0 .33.14.644.39.87a53.627 53.627 0 00.827.928c1.355 1.978 3.595 3.217 6.457 3.217a2.5 2.5 0 002.491-2.502c.029-1.418-.489-2.72-1.275-3.792zm-3.421 9.635c-.777 0-1.415-.644-1.415-1.437 0-.784.638-1.427 1.415-1.427.784 0 1.423.643 1.423 1.427 0 .793-.639 1.437-1.423 1.437zm-7.322 0c-.777 0-1.415-.644-1.415-1.437 0-.784.638-1.427 1.415-1.427.784 0 1.423.643 1.423 1.427 0 .793-.639 1.437-1.423 1.437z" />
                    )}
                  </svg>
                </a>
              ))}
            </div>
          </div>
          {Object.entries(FOOTER_LINKS).map(([category, links]) => (
            <div key={category}>
              <h4 className="font-medium text-white mb-4">{category.charAt(0).toUpperCase() + category.slice(1)}</h4>
              <ul className="space-y-2">
                {links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="text-sm text-white/60 hover:text-white transition-colors">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="pt-8 border-t border-watched-border flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-sm text-white/50">
            © {new Date().getFullYear()} watched. All rights reserved.
          </p>
          <p className="text-sm text-white/50">
            Data provided by <a href="https://www.themoviedb.org/" target="_blank" rel="noopener noreferrer" className="hover:text-white underline">TMDB</a> and <a href="https://anilist.co/" target="_blank" rel="noopener noreferrer" className="hover:text-white underline">AniList</a>.
          </p>
        </div>
      </div>
    </footer>
  );
}