// language: TypeScript, file: apps/web/src/app/live-tv/LiveTvClient.tsx
// Client component for Live TV - handles channel switching, EPG, search

"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Search, Tv, Clock, Play, Pause } from "lucide-react";
import { cn } from "@/lib/utils";

interface Channel {
  id: string;
  name: string;
  group: string;
  logo: string | null;
  streamUrl: string;
  referrer: string | null;
  userAgent: string | null;
  sourceId: string;
  sourceName: string;
  now: EpgEvent | null;
  next: EpgEvent | null;
}

interface EpgEvent {
  id: string;
  title: string;
  description: string | null;
  start: string;
  end: string;
  category: string | null;
  icon: string | null;
  season: number | null;
  episode: number | null;
}

interface Group {
  group: string;
  channels: Channel[];
}

interface LiveTvClientProps {
  initialGroups: Group[];
  userId: string;
}

export default function LiveTvClient({ initialGroups, userId }: LiveTvClientProps) {
  const [groups, setGroups] = useState<Group[]>(initialGroups);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedChannel, setSelectedChannel] = useState<Channel | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const epgUpdateRef = useRef<NodeJS.Timeout>();

  // Filter groups based on search
  const filteredGroups = groups
    .map((g) => ({
      ...g,
      channels: g.channels.filter((c) =>
        c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.group.toLowerCase().includes(searchQuery.toLowerCase())
      ),
    }))
    .filter((g) => g.channels.length > 0);

  // EPG update interval
  useEffect(() => {
    epgUpdateRef.current = setInterval(() => {
      setGroups((prev) =>
        prev.map((g) => ({
          ...g,
          channels: g.channels.map((c) => {
            const now = new Date();
            const current = c.now;
            const next = c.next;
            if (current && new Date(current.end) <= now) {
              return { ...c, now: next, next: null };
            }
            return c;
          }),
        }))
      );
    }, 30_000);
    return () => clearInterval(epgUpdateRef.current);
  }, []);

  const handleChannelClick = useCallback((channel: Channel) => {
    setSelectedChannel(channel);
    setIsPlaying(true);
    setCurrentTime(0);
  }, []);

  const formatTime = (dateStr: string) => {
    return new Date(dateStr).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  const formatDuration = (start: string, end: string) => {
    const mins = Math.round((new Date(end).getTime() - new Date(start).getTime()) / 60000);
    return `${mins}m`;
  };

  return (
    <div className="h-screen flex flex-col bg-watched-bg">
      {/* Header */}
      <header className="border-b border-watched-border px-4 py-3 flex-shrink-0">
        <div className="max-w-full mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Tv className="h-8 w-8 text-watched-accent" />
            <h1 className="font-display text-2xl font-bold text-white">Live TV</h1>
          </div>
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/40" />
            <input
              type="search"
              placeholder="Search channels..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-lg bg-watched-card border border-watched-border text-white placeholder-white/40 focus:border-watched-accent focus:outline-none focus:ring-1 focus:ring-watched-accent"
            />
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 overflow-hidden flex">
        {/* Channel list sidebar */}
        <aside className="w-72 border-r border-watched-border bg-watched-card/50 overflow-y-auto flex-shrink-0">
          {filteredGroups.length === 0 ? (
            <div className="p-8 text-center text-white/40">
              {searchQuery ? "No channels match your search" : "No IPTV sources configured. Add one in Settings."}
            </div>
          ) : (
            <div className="p-3 space-y-4">
              {filteredGroups.map((group) => (
                <div key={group.group} className="space-y-2">
                  <h2 className="px-2 text-xs font-semibold text-white/50 uppercase tracking-wider">
                    {group.group} ({group.channels.length})
                  </h2>
                  <div className="space-y-1">
                    {group.channels.map((channel) => (
                      <button
                        key={channel.id}
                        onClick={() => handleChannelClick(channel)}
                        className={cn(
                          "w-full text-left p-2 rounded-lg transition-colors",
                          "hover:bg-watched-accent/10",
                          selectedChannel?.id === channel.id
                            ? "bg-watched-accent/20 text-watched-accent"
                            : "text-white/80 hover:text-white"
                        )}
                      >
                        <div className="flex items-center gap-2">
                          {channel.logo ? (
                            <Image
                              src={channel.logo}
                              alt=""
                              width={24}
                              height={24}
                              className="rounded"
                              unoptimized
                            />
                          ) : (
                            <div className="w-6 h-6 rounded bg-watched-border flex items-center justify-center">
                              <Tv className="h-3 w-3 text-white/40" />
                            </div>
                          )}
                          <span className="truncate text-sm font-medium">{channel.name}</span>
                        </div>
                        {(channel.now || channel.next) && (
                          <div className="mt-1 text-xs text-white/50 flex items-center gap-1">
                            {channel.now && (
                              <>
                                <Play className="h-3 w-3" />
                                <span>{channel.now.title}</span>
                                <span className="text-white/30">({formatTime(channel.now.start)}–{formatTime(channel.now.end)})</span>
                              </>
                            )}
                            {channel.next && (
                              <>
                                <Clock className="h-3 w-3" />
                                <span>{channel.next.title}</span>
                                <span className="text-white/30">({formatTime(channel.next.start)})</span>
                              </>
                            )}
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </aside>

        {/* Player area */}
        <div className="flex-1 flex flex-col min-w-0">
          {selectedChannel ? (
            <>
              {/* Now playing info */}
              <div className="px-4 py-3 border-b border-watched-border bg-watched-card/50">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    {selectedChannel.logo ? (
                      <Image src={selectedChannel.logo} alt="" width={48} height={48} className="rounded" unoptimized />
                    ) : (
                      <div className="w-12 h-12 rounded bg-watched-border flex items-center justify-center">
                        <Tv className="h-6 w-6 text-white/40" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <h2 className="font-semibold text-white truncate">{selectedChannel.name}</h2>
                      <p className="text-sm text-white/50">{selectedChannel.sourceName} • {selectedChannel.group}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {selectedChannel.now && (
                      <div className="text-right hidden sm:block">
                        <p className="text-xs text-white/40">NOW</p>
                        <p className="text-sm font-medium text-white truncate max-w-xs">{selectedChannel.now.title}</p>
                        <p className="text-xs text-white/50">{formatTime(selectedChannel.now.start)} – {formatTime(selectedChannel.now.end)}</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Video player */}
              <div className="flex-1 relative bg-black flex items-center justify-center">
                <video
                  ref={videoRef}
                  className="w-full h-full object-contain"
                  autoPlay
                  playsInline
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                  onError={() => alert("Failed to load stream. The channel may be offline or require different headers.")}
                >
                  <source src={selectedChannel.streamUrl} type="application/vnd.apple.mpegurl" />
                </video>

                {/* LIVE badge */}
                <div className="absolute top-4 left-4 z-10">
                  <span className="px-2 py-1 bg-red-600 text-white text-xs font-bold rounded animate-pulse flex items-center gap-1">
                    <span className="w-2 h-2 bg-white rounded-full" />
                    LIVE
                  </span>
                </div>

                {/* EPG next */}
                {selectedChannel.next && (
                  <div className="absolute bottom-4 left-4 right-4 z-10 bg-black/80 backdrop-blur p-3 rounded-lg border border-white/10">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs text-white/50">NEXT</p>
                        <p className="text-sm font-medium text-white">{selectedChannel.next.title}</p>
                        <p className="text-xs text-white/50">Starts at {formatTime(selectedChannel.next.start)} • {formatDuration(selectedChannel.next.start, selectedChannel.next.end)}</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Controls overlay */}
                <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/80 to-transparent">
                  <div className="flex items-center gap-4 max-w-4xl mx-auto">
                    <button
                      onClick={() => videoRef.current?.pause()}
                      disabled={!isPlaying}
                      className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors disabled:opacity-50"
                      aria-label="Pause"
                    >
                      <Pause className="h-5 w-5" />
                    </button>
                    <button
                      onClick={() => videoRef.current?.play()}
                      disabled={isPlaying}
                      className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors disabled:opacity-50"
                      aria-label="Play"
                    >
                      <Play className="h-5 w-5" />
                    </button>
                    <div className="flex-1 flex items-center gap-2 text-white/80 text-sm">
                      <span>{Math.floor(currentTime / 60)}:{String(Math.floor(currentTime % 60)).padStart(2, "0")}</span>
                      <div className="flex-1 h-1 bg-white/20 rounded-full" />
                      <span>LIVE</span>
                    </div>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-white/40">
              <div className="text-center">
                <Tv className="h-16 w-16 mx-auto mb-4 text-white/20" />
                <p className="text-lg">Select a channel to start watching</p>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}