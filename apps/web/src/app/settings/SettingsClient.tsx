// language: TypeScript, file: apps/web/src/app/settings/SettingsClient.tsx
// Client component for Settings - handles forms with mutations

"use client";

import { useState, useTransition } from "react";
import { ChevronDown, ChevronUp, Trash2, Plus, ToggleLeft, ToggleRight, ExternalLink, Save, Loader2, AlertCircle, CheckCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface DebridAccount {
  id: string;
  type: "REAL_DEBRID" | "ALLDEBRID" | "PREMIUMIZE";
  username: string | null;
  email: string | null;
  isActive: boolean;
  expiresAt: string | null;
  createdAt: string;
}

interface Addon {
  id: string;
  name: string;
  manifestUrl: string;
  isEnabled: boolean;
  priority: number;
  healthScore: number;
  lastChecked: string | null;
  createdAt: string;
}

interface IPTVSource {
  id: string;
  name: string;
  type: "M3U" | "XTREAM";
  url: string;
  username: string | null;
  password: string | null;
  epgUrl: string | null;
  isEnabled: boolean;
  isGlobal: boolean;
  lastSync: string | null;
  channelCount: number;
  createdAt: string;
}

interface UserSettings {
  id: string;
  theme: "LIGHT" | "DARK" | "SYSTEM";
  language: string;
  autoplay: boolean;
  skipIntro: boolean;
  skipCredits: boolean;
  subtitleLanguage: string;
  subtitleSize: number;
  subtitleColor: string;
  subtitleBackground: string;
  audioLanguage: string;
  playbackSpeed: number;
  qualityPreference: string;
  dataSaver: boolean;
  notificationsEnabled: boolean;
  emailNotifications: boolean;
}

interface SettingsClientProps {
  initialData: {
    debridAccounts: DebridAccount[];
    addons: Addon[];
    iptvSources: IPTVSource[];
    userSettings: UserSettings | null;
  };
  userId: string;
}

function Section({ title, description, children, className = "" }: {
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("space-y-4 rounded-xl border border-watched-border bg-watched-card/60 p-6", className)}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-white">{title}</h2>
          {description && <p className="mt-1 text-sm text-white/60">{description}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function Card({ title, subtitle, children, actions, className = "" }: {
  title: string;
  subtitle?: string;
  children?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("rounded-lg border border-watched-border bg-watched-card/40 p-4", className)}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <h3 className="font-medium text-white truncate">{title}</h3>
          {subtitle && <p className="mt-0.5 text-sm text-white/50 truncate">{subtitle}</p>}
        </div>
        {actions && <div className="flex-shrink-0">{actions}</div>}
      </div>
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}

function StatusBadge({ active, label = "Active" }: { active: boolean; label?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium", active ? "bg-green-500/20 text-green-400" : "bg-watched-border text-white/50")}>
      {active ? "●" : "○"} {label}
    </span>
  );
}

function FormatDate(dateStr: string | null) {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export default function SettingsClient({ initialData, userId }: SettingsClientProps) {
  const [isPending, startTransition] = useTransition();
  const [toasts, setToasts] = useState<Array<{ id: number; message: string; type: "success" | "error" }>>([]);

  // Local state for forms
  const [debridForm, setDebridForm] = useState({ type: "REAL_DEBRID" as const, token: "" });
  const [addonForm, setAddonForm] = useState({ manifestUrl: "", name: "", priority: 0 });
  const [iptvForm, setIptvForm] = useState<{ name: string; type: "M3U" | "XTREAM"; url: string; username: string; password: string; epgUrl: string }>({ name: "", type: "M3U", url: "", username: "", password: "", epgUrl: "" });
  const [userSettings, setUserSettings] = useState(initialData.userSettings);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    debrid: true,
    addons: true,
    iptv: true,
    playback: true,
    appearance: true,
  });

  const addToast = (message: string, type: "success" | "error") => {
    const id = Date.now();
    setToasts((t) => [...t, { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5000);
  };

  const handleDebridSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!debridForm.token.trim()) return;

    try {
      const res = await fetch("/api/debrid", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(debridForm),
      });
      if (!res.ok) throw new Error(await res.text());
      addToast(`${debridForm.type} connected successfully`, "success");
      setDebridForm({ type: "REAL_DEBRID", token: "" });
      window.location.reload();
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Failed to add debrid account", "error");
    }
  };

  const handleDebridDelete = async (id: string) => {
    if (!confirm("Remove this debrid account?")) return;
    try {
      const res = await fetch(`/api/debrid/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete");
      addToast("Debrid account removed", "success");
      window.location.reload();
    } catch {
      addToast("Failed to remove debrid account", "error");
    }
  };

  const handleDebridToggle = async (id: string, isActive: boolean) => {
    try {
      const res = await fetch(`/api/debrid/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ isActive: !isActive }),
      });
      if (!res.ok) throw new Error("Failed to update");
      window.location.reload();
    } catch {
      addToast("Failed to update debrid account", "error");
    }
  };

  const handleAddonSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addonForm.manifestUrl.trim()) return;

    try {
      const res = await fetch("/api/addons", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(addonForm),
      });
      if (!res.ok) throw new Error(await res.text());
      addToast("Stremio addon added", "success");
      setAddonForm({ manifestUrl: "", name: "", priority: 0 });
      window.location.reload();
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Failed to add addon", "error");
    }
  };

  const handleAddonDelete = async (id: string) => {
    if (!confirm("Remove this addon?")) return;
    try {
      const res = await fetch(`/api/addons/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete");
      addToast("Addon removed", "success");
      window.location.reload();
    } catch {
      addToast("Failed to remove addon", "error");
    }
  };

  const handleAddonToggle = async (id: string, isEnabled: boolean) => {
    try {
      const res = await fetch(`/api/addons/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ isEnabled: !isEnabled }),
      });
      if (!res.ok) throw new Error("Failed to update");
      window.location.reload();
    } catch {
      addToast("Failed to update addon", "error");
    }
  };

  const handleIptvSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!iptvForm.name.trim() || !iptvForm.url.trim()) return;

    try {
      const res = await fetch("/api/iptv/sources", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(iptvForm),
      });
      if (!res.ok) throw new Error(await res.text());
      addToast("IPTV source added and sync started", "success");
      setIptvForm({ name: "", type: "M3U", url: "", username: "", password: "", epgUrl: "" });
      window.location.reload();
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Failed to add IPTV source", "error");
    }
  };

  const handleIptvDelete = async (id: string) => {
    if (!confirm("Remove this IPTV source and all its channels?")) return;
    try {
      const res = await fetch(`/api/iptv/sources/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete");
      addToast("IPTV source removed", "success");
      window.location.reload();
    } catch {
      addToast("Failed to remove IPTV source", "error");
    }
  };

  const handleIptvSync = async (id: string) => {
    try {
      const res = await fetch(`/api/iptv/sources/${id}/sync`, { method: "POST" });
      if (!res.ok) throw new Error(await res.text());
      addToast("Sync completed", "success");
      window.location.reload();
    } catch {
      addToast("Sync failed", "error");
    }
  };

  const handleIptvToggle = async (id: string, isEnabled: boolean) => {
    try {
      const res = await fetch(`/api/iptv/sources/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ isEnabled: !isEnabled }),
      });
      if (!res.ok) throw new Error("Failed to update");
      window.location.reload();
    } catch {
      addToast("Failed to update IPTV source", "error");
    }
  };

  const handleUserSettingsChange = (key: string, value: any) => {
    setUserSettings((prev) => prev ? { ...prev, [key]: value } : null);
  };

  const handleUserSettingsSave = async () => {
    if (!userSettings) return;
    try {
      const res = await fetch("/api/user/settings", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(userSettings),
      });
      if (!res.ok) throw new Error("Failed to save");
      addToast("Settings saved", "success");
    } catch {
      addToast("Failed to save settings", "error");
    }
  };

  const formatDuration = (createdAt: string) => {
    const days = Math.floor((Date.now() - new Date(createdAt).getTime()) / 86400000);
    return days === 0 ? "Today" : `${days}d ago`;
  };

  return (
    <div className="min-h-screen bg-watched-bg">
      {/* Toasts */}
      <div className="fixed top-4 right-4 z-50 flex flex-col gap-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={cn(
              "flex items-center gap-3 rounded-lg border p-4 shadow-lg max-w-sm animate-slide-in",
              toast.type === "success" ? "border-green-500/30 bg-green-500/10 text-green-400" : "border-red-500/30 bg-red-500/10 text-red-400"
            )}
          >
            {toast.type === "success" ? <CheckCircle className="h-5 w-5 flex-shrink-0" /> : <AlertCircle className="h-5 w-5 flex-shrink-0" />}
            <span className="text-sm">{toast.message}</span>
          </div>
        ))}
      </div>

      <main className="mx-auto max-w-4xl px-4 py-8 md:px-6">
        <header className="mb-8">
          <h1 className="font-display text-3xl font-bold text-white">Settings</h1>
          <p className="mt-2 text-white/60">Manage your sources, playback preferences, and appearance</p>
        </header>

        <div className="space-y-6">
          {/* Debrid */}
          <Section
            title="Debrid Services"
            description="Connect Real-Debrid, AllDebrid, or Premiumize to resolve torrents and unlock hosters."
          >
            <form onSubmit={handleDebridSubmit} className="space-y-3 mb-6 p-4 rounded-lg border border-watched-border bg-watched-card/40">
              <h4 className="font-medium text-white">Add Debrid Account</h4>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs text-white/50 mb-1">Provider</label>
                  <select
                    value={debridForm.type}
                    onChange={(e) => setDebridForm({ ...debridForm, type: e.target.value as any })}
                    className="w-full rounded-md border border-watched-border bg-watched-card px-3 py-2 text-sm text-white"
                  >
                    <option value="REAL_DEBRID">Real-Debrid</option>
                    <option value="ALLDEBRID">AllDebrid</option>
                    <option value="PREMIUMIZE">Premiumize</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs text-white/50 mb-1">API Token</label>
                  <input
                    type="password"
                    value={debridForm.token}
                    onChange={(e) => setDebridForm({ ...debridForm, token: e.target.value })}
                    placeholder="Paste your API token here"
                    className="w-full rounded-md border border-watched-border bg-watched-card px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>
              <button type="submit" disabled={isPending || !debridForm.token.trim()} className="flex items-center gap-2 rounded-md bg-watched-red px-4 py-2 text-sm font-medium text-white hover:bg-watched-red/90 disabled:opacity-50">
                <Plus className="h-4 w-4" /> Connect
              </button>
            </form>

            {initialData.debridAccounts.length === 0 ? (
              <p className="text-center text-white/40 py-8">No debrid accounts connected</p>
            ) : (
              <div className="space-y-3">
                {initialData.debridAccounts.map((account) => (
                  <Card
                    key={account.id}
                    title={account.type}
                    subtitle={account.username || account.email || `Created ${formatDuration(account.createdAt)}`}
                    actions={
                      <div className="flex items-center gap-2">
                        <StatusBadge active={account.isActive} label={account.isActive ? "Active" : "Disabled"} />
                        <button
                          onClick={() => handleDebridToggle(account.id, account.isActive)}
                          className="text-xs text-white/50 hover:text-white"
                          aria-label={account.isActive ? "Disable" : "Enable"}
                        >
                          {account.isActive ? "Disable" : "Enable"}
                        </button>
                        <button
                          onClick={() => handleDebridDelete(account.id)}
                          className="text-xs text-red-400 hover:text-red-300"
                        >
                          Remove
                        </button>
                      </div>
                    }
                  >
                    <dl className="grid grid-cols-2 gap-2 text-sm">
                      <dt className="text-white/50">Expires</dt>
                      <dd className="text-white">{FormatDate(account.expiresAt)}</dd>
                      <dt className="text-white/50">Added</dt>
                      <dd className="text-white">{FormatDate(account.createdAt)}</dd>
                    </dl>
                  </Card>
                ))}
              </div>
            )}
          </Section>

          {/* Stremio Addons */}
          <Section
            title="Stremio Addons"
            description="Add community addons (manifest URLs) to expand your source catalog. Higher priority addons are tried first."
          >
            <form onSubmit={handleAddonSubmit} className="space-y-3 mb-6 p-4 rounded-lg border border-watched-border bg-watched-card/40">
              <h4 className="font-medium text-white">Add Stremio Addon</h4>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs text-white/50 mb-1">Manifest URL</label>
                  <input
                    type="url"
                    value={addonForm.manifestUrl}
                    onChange={(e) => setAddonForm({ ...addonForm, manifestUrl: e.target.value })}
                    placeholder="https://addon.example/manifest.json"
                    className="w-full rounded-md border border-watched-border bg-watched-card px-3 py-2 text-sm text-white"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs text-white/50 mb-1">Name (optional)</label>
                    <input
                      type="text"
                      value={addonForm.name}
                      onChange={(e) => setAddonForm({ ...addonForm, name: e.target.value })}
                      placeholder="Auto-detected from manifest"
                      className="w-full rounded-md border border-watched-border bg-watched-card px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-white/50 mb-1">Priority</label>
                    <input
                      type="number"
                      value={addonForm.priority}
                      onChange={(e) => setAddonForm({ ...addonForm, priority: Number(e.target.value) })}
                      className="w-full rounded-md border border-watched-border bg-watched-card px-3 py-2 text-sm text-white"
                    />
                  </div>
                </div>
              </div>
              <button type="submit" disabled={isPending || !addonForm.manifestUrl.trim()} className="flex items-center gap-2 rounded-md bg-watched-red px-4 py-2 text-sm font-medium text-white hover:bg-watched-red/90 disabled:opacity-50">
                <Plus className="h-4 w-4" /> Add Addon
              </button>
            </form>

            {initialData.addons.length === 0 ? (
              <p className="text-center text-white/40 py-8">No Stremio addons configured</p>
            ) : (
              <div className="space-y-3">
                {initialData.addons.map((addon) => (
                  <Card
                    key={addon.id}
                    title={addon.name}
                    subtitle={addon.manifestUrl}
                    actions={
                      <div className="flex items-center gap-2">
                        <StatusBadge active={addon.isEnabled} />
                        <button
                          onClick={() => handleAddonToggle(addon.id, addon.isEnabled)}
                          className="text-xs text-white/50 hover:text-white"
                        >
                          {addon.isEnabled ? "Disable" : "Enable"}
                        </button>
                        <button
                          onClick={() => handleAddonDelete(addon.id)}
                          className="text-xs text-red-400 hover:text-red-300"
                        >
                          Remove
                        </button>
                      </div>
                    }
                  >
                    <dl className="grid grid-cols-3 gap-2 text-sm">
                      <dt className="text-white/50">Priority</dt>
                      <dd className="text-white">{addon.priority}</dd>
                      <dt className="text-white/50">Health</dt>
                      <dd className="text-white">{addon.healthScore}%</dd>
                      <dt className="text-white/50">Last Checked</dt>
                      <dd className="text-white">{FormatDate(addon.lastChecked)}</dd>
                    </dl>
                  </Card>
                ))}
              </div>
            )}
          </Section>

          {/* IPTV Sources */}
          <Section
            title="IPTV Sources"
            description="Add M3U playlists or Xtream Codes credentials. Channels and EPG will be synced automatically."
          >
            <form onSubmit={handleIptvSubmit} className="space-y-3 mb-6 p-4 rounded-lg border border-watched-border bg-watched-card/40">
              <h4 className="font-medium text-white">Add IPTV Source</h4>
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs text-white/50 mb-1">Name</label>
                    <input
                      type="text"
                      value={iptvForm.name}
                      onChange={(e) => setIptvForm({ ...iptvForm, name: e.target.value })}
                      placeholder="My M3U Playlist"
                      className="w-full rounded-md border border-watched-border bg-watched-card px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-white/50 mb-1">Type</label>
                    <select
                      value={iptvForm.type}
                      onChange={(e) => setIptvForm({ ...iptvForm, type: e.target.value as any })}
                      className="w-full rounded-md border border-watched-border bg-watched-card px-3 py-2 text-sm text-white"
                    >
                      <option value="M3U">M3U Playlist</option>
                      <option value="XTREAM">Xtream Codes</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-white/50 mb-1">URL</label>
                  <input
                    type="url"
                    value={iptvForm.url}
                    onChange={(e) => setIptvForm({ ...iptvForm, url: e.target.value })}
                    placeholder={iptvForm.type === "M3U" ? "https://example.com/playlist.m3u" : "https://panel.example:8443"}
                    className="w-full rounded-md border border-watched-border bg-watched-card px-3 py-2 text-sm text-white"
                  />
                </div>
                {iptvForm.type === "XTREAM" && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs text-white/50 mb-1">Username</label>
                      <input
                        type="text"
                        value={iptvForm.username}
                        onChange={(e) => setIptvForm({ ...iptvForm, username: e.target.value })}
                        className="w-full rounded-md border border-watched-border bg-watched-card px-3 py-2 text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-white/50 mb-1">Password</label>
                      <input
                        type="password"
                        value={iptvForm.password}
                        onChange={(e) => setIptvForm({ ...iptvForm, password: e.target.value })}
                        className="w-full rounded-md border border-watched-border bg-watched-card px-3 py-2 text-sm text-white"
                      />
                    </div>
                  </div>
                )}
                <div>
                  <label className="block text-xs text-white/50 mb-1">EPG URL (optional)</label>
                  <input
                    type="url"
                    value={iptvForm.epgUrl}
                    onChange={(e) => setIptvForm({ ...iptvForm, epgUrl: e.target.value })}
                    placeholder="https://example.com/epg.xml.gz"
                    className="w-full rounded-md border border-watched-border bg-watched-card px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>
              <button type="submit" disabled={isPending || !iptvForm.name.trim() || !iptvForm.url.trim()} className="flex items-center gap-2 rounded-md bg-watched-red px-4 py-2 text-sm font-medium text-white hover:bg-watched-red/90 disabled:opacity-50">
                <Plus className="h-4 w-4" /> Add Source
              </button>
            </form>

            {initialData.iptvSources.length === 0 ? (
              <p className="text-center text-white/40 py-8">No IPTV sources configured</p>
            ) : (
              <div className="space-y-3">
                {initialData.iptvSources.map((source) => (
                  <Card
                    key={source.id}
                    title={source.name}
                    subtitle={`${source.type} · ${source.channelCount} channels · ${source.isGlobal ? "Global" : "Personal"}`}
                    actions={
                      <div className="flex items-center gap-2">
                        <StatusBadge active={source.isEnabled} />
                        <button
                          onClick={() => handleIptvToggle(source.id, source.isEnabled)}
                          className="text-xs text-white/50 hover:text-white"
                        >
                          {source.isEnabled ? "Disable" : "Enable"}
                        </button>
                        <button
                          onClick={() => handleIptvSync(source.id)}
                          disabled={isPending}
                          className="flex items-center gap-1 text-xs text-watched-red hover:text-red-300 disabled:opacity-50"
                        >
                          <ExternalLink className="h-3 w-3" /> Sync
                        </button>
                        <button
                          onClick={() => handleIptvDelete(source.id)}
                          className="text-xs text-red-400 hover:text-red-300"
                        >
                          Remove
                        </button>
                      </div>
                    }
                  >
                    <dl className="grid grid-cols-3 gap-2 text-sm">
                      <dt className="text-white/50">URL</dt>
                      <dd className="text-white truncate max-w-xs">{source.url}</dd>
                      <dt className="text-white/50">Last Sync</dt>
                      <dd className="text-white">{FormatDate(source.lastSync)}</dd>
                      <dt className="text-white/50">Channels</dt>
                      <dd className="text-white">{source.channelCount}</dd>
                    </dl>
                  </Card>
                ))}
              </div>
            )}
          </Section>

          {/* Appearance */}
          <Section
            title="Appearance"
            description="Customize the look and feel of the app."
          >
            <Card title="Theme" subtitle="Choose your preferred color scheme">
              <div className="grid gap-3 sm:grid-cols-3">
                {(["LIGHT", "DARK", "SYSTEM"] as const).map((theme) => (
                  <button
                    key={theme}
                    onClick={() => handleUserSettingsChange("theme", theme)}
                    className={cn(
                      "flex flex-col items-center gap-2 p-4 rounded-lg border-2 transition-colors",
                      userSettings?.theme === theme
                        ? "border-watched-red bg-watched-red/10"
                        : "border-watched-border hover:border-white/10"
                    )}
                  >
                    <span className="text-lg font-medium text-white capitalize">{theme.toLowerCase()}</span>
                    <span className="text-xs text-white/50">
                      {theme === "SYSTEM" ? "Follows OS" : theme === "DARK" ? "Dark mode" : "Light mode"}
                    </span>
                  </button>
                ))}
              </div>
            </Card>
          </Section>

          {/* Playback Preferences */}
          <Section
            title="Playback"
            description="Configure default player behavior."
          >
            <Card title="Autoplay" subtitle="Automatically play the next episode">
              <div className="flex items-center justify-between">
                <span className="text-white">Enabled</span>
                <button
                  onClick={() => handleUserSettingsChange("autoplay", !userSettings?.autoplay)}
                  className={cn("relative w-12 h-6 rounded-full transition-colors", userSettings?.autoplay ? "bg-watched-red" : "bg-watched-border")}
                  role="switch"
                  aria-checked={userSettings?.autoplay}
                >
                  <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform", userSettings?.autoplay ? "translate-x-6" : "translate-x-0.5")} />
                </button>
              </div>
            </Card>

            <Card title="Skip Intro" subtitle="Automatically skip intro sequences when available">
              <div className="flex items-center justify-between">
                <span className="text-white">Enabled</span>
                <button
                  onClick={() => handleUserSettingsChange("skipIntro", !userSettings?.skipIntro)}
                  className={cn("relative w-12 h-6 rounded-full transition-colors", userSettings?.skipIntro ? "bg-watched-red" : "bg-watched-border")}
                  role="switch"
                  aria-checked={userSettings?.skipIntro}
                >
                  <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform", userSettings?.skipIntro ? "translate-x-6" : "translate-x-0.5")} />
                </button>
              </div>
            </Card>

            <Card title="Skip Credits" subtitle="Automatically skip end credits when available">
              <div className="flex items-center justify-between">
                <span className="text-white">Enabled</span>
                <button
                  onClick={() => handleUserSettingsChange("skipCredits", !userSettings?.skipCredits)}
                  className={cn("relative w-12 h-6 rounded-full transition-colors", userSettings?.skipCredits ? "bg-watched-red" : "bg-watched-border")}
                  role="switch"
                  aria-checked={userSettings?.skipCredits}
                >
                  <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform", userSettings?.skipCredits ? "translate-x-6" : "translate-x-0.5")} />
                </button>
              </div>
            </Card>

            <Card title="Default Subtitle Language" subtitle="Preferred subtitle language code">
              <input
                type="text"
                value={userSettings?.subtitleLanguage ?? "en"}
                onChange={(e) => handleUserSettingsChange("subtitleLanguage", e.target.value)}
                className="w-full max-w-xs rounded-md border border-watched-border bg-watched-card px-3 py-2 text-sm text-white"
                placeholder="en"
              />
            </Card>

            <Card title="Default Audio Language" subtitle="Preferred audio track language">
              <input
                type="text"
                value={userSettings?.audioLanguage ?? "original"}
                onChange={(e) => handleUserSettingsChange("audioLanguage", e.target.value)}
                className="w-full max-w-xs rounded-md border border-watched-border bg-watched-card px-3 py-2 text-sm text-white"
                placeholder="original"
              />
            </Card>

            <Card title="Data Saver" subtitle="Prefer lower quality streams on metered connections">
              <div className="flex items-center justify-between">
                <span className="text-white">Enabled</span>
                <button
                  onClick={() => handleUserSettingsChange("dataSaver", !userSettings?.dataSaver)}
                  className={cn("relative w-12 h-6 rounded-full transition-colors", userSettings?.dataSaver ? "bg-watched-red" : "bg-watched-border")}
                  role="switch"
                  aria-checked={userSettings?.dataSaver}
                >
                  <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform", userSettings?.dataSaver ? "translate-x-6" : "translate-x-0.5")} />
                </button>
              </div>
            </Card>

            <div className="flex justify-end pt-4">
              <button
                onClick={handleUserSettingsSave}
                disabled={isPending}
                className="flex items-center gap-2 rounded-md bg-watched-red px-4 py-2 text-sm font-medium text-white hover:bg-watched-red/90 disabled:opacity-50"
              >
                <Save className="h-4 w-4" /> Save Preferences
              </button>
            </div>
          </Section>
        </div>
      </main>
    </div>
  );
}