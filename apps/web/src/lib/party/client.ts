// language: TypeScript, file: apps/web/src/lib/party/client.ts
// Client-side Watch Party hook using Socket.IO client.

"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { io, Socket } from "socket.io-client";

interface PartyState {
  currentTime: number;
  isPlaying: boolean;
  mediaId: string;
  mediaType: string;
  episodeId?: string;
  updatedAt: number;
}

interface PartyParticipant {
  userId: string;
  isHost: boolean;
}

interface UsePartyOptions {
  partyId: string;
  userId: string;
  token?: string;
  onStateUpdate?: (state: Partial<PartyState>) => void;
  onParticipantChange?: (participants: PartyParticipant[]) => void;
  onError?: (error: { code: string; message: string }) => void;
  onHostChange?: (newHostId: string) => void;
}

export function useParty({
  partyId,
  userId,
  token,
  onStateUpdate,
  onParticipantChange,
  onError,
  onHostChange,
}: UsePartyOptions) {
  const socketRef = useRef<Socket | null>(null);
  const [state, setState] = useState<PartyState | null>(null);
  const [participants, setParticipants] = useState<PartyParticipant[]>([]);
  const [isHost, setIsHost] = useState(false);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout>();

  useEffect(() => {
    if (!partyId || !userId) return;

    const socket = io(process.env.NEXT_PUBLIC_APP_URL || "", {
      path: "/api/party/socket",
      auth: { token, userId },
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    socketRef.current = socket;

    socket.on("connect", () => {
      setConnected(true);
      setError(null);
      socket.emit("join-party", { partyId });
    });

    socket.on("disconnect", (reason) => {
      setConnected(false);
      if (reason === "io server disconnect") {
        // Server explicitly disconnected, don't reconnect
        socket.connect();
      }
    });

    socket.on("party-state", (data: { state: PartyState; participants: PartyParticipant[]; isHost: boolean }) => {
      setState(data.state);
      setParticipants(data.participants);
      setIsHost(data.isHost);
    });

    socket.on("party-state-update", (update: Partial<PartyState> & { source: string }) => {
      setState((prev) => prev ? { ...prev, ...update } : null);
      onStateUpdate?.(update);
    });

    socket.on("party-participant-joined", (data: { userId: string; isHost: boolean; participantCount: number }) => {
      setParticipants((prev) => [...prev, { userId: data.userId, isHost: data.isHost }]);
      onParticipantChange?.([...participants, { userId: data.userId, isHost: data.isHost }]);
    });

    socket.on("party-participant-left", (data: { userId: string; isHost: boolean; participantCount: number }) => {
      setParticipants((prev) => prev.filter((p) => p.userId !== data.userId));
      onParticipantChange?.(participants.filter((p) => p.userId !== data.userId));
    });

    socket.on("party-host-changed", (data: { newHostId: string }) => {
      setParticipants((prev) => prev.map((p) => ({ ...p, isHost: p.userId === data.newHostId })));
      setIsHost(userId === data.newHostId);
      onHostChange?.(data.newHostId);
    });

    socket.on("party-error", (err: { code: string; message: string }) => {
      setError(err);
      onError?.(err);
    });

    return () => {
      socket.emit("leave-party", { partyId });
      socket.disconnect();
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
    };
  }, [partyId, userId, token, onStateUpdate, onParticipantChange, onError, onHostChange, participants, userId]);

  const sendHeartbeat = useCallback((currentTime: number, isPlaying: boolean) => {
    socketRef.current?.emit("party-heartbeat", { partyId, currentTime, isPlaying });
  }, [partyId]);

  const requestSync = useCallback(() => {
    socketRef.current?.emit("party-sync-request", { partyId });
  }, [partyId]);

  const updateState = useCallback((update: Partial<PartyState>) => {
    if (!isHost) return;
    socketRef.current?.emit("party-state-update", { partyId, state: update });
  }, [partyId, isHost]);

  const play = useCallback(() => updateState({ isPlaying: true }), [updateState]);
  const pause = useCallback(() => updateState({ isPlaying: false }), [updateState]);
  const seek = useCallback((currentTime: number) => updateState({ currentTime }), [updateState]);

  return {
    state,
    participants,
    isHost,
    connected,
    error,
    sendHeartbeat,
    requestSync,
    play,
    pause,
    seek,
  };
}