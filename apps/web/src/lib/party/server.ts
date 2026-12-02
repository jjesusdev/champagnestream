// language: TypeScript, file: apps/web/src/lib/party/server.ts
// Watch Party WebSocket server using Socket.IO.
// Runs as a standalone server or integrated with Next.js custom server.

import { Server as HttpServer } from "http";
import { Server as SocketIOServer, Socket } from "socket.io";
import { prisma } from "@repo/db/client";
import { logger } from "@/lib/logger";

interface PartyState {
  currentTime: number;
  isPlaying: boolean;
  mediaId: string;
  mediaType: string;
  episodeId?: string;
  updatedAt: number;
}

interface PartyClient {
  id: string;
  userId: string;
  partyId: string;
  socket: Socket;
  lastSeen: number;
  isHost: boolean;
}

const partyStates = new Map<string, PartyState>();
const partyClients = new Map<string, PartyClient[]>();
const HEARTBEAT_INTERVAL = 2000;
const DRIFT_THRESHOLD = 1500;
const CLIENT_TIMEOUT = 10000;

export function createPartySocketServer(httpServer: HttpServer) {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
      methods: ["GET", "POST"],
      credentials: true,
    },
    pingInterval: 10000,
    pingTimeout: 5000,
  });

  io.use(async (socket, next) => {
    // Authenticate via session cookie or token
    const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.replace("Bearer ", "");
    if (!token) return next(new Error("Authentication required"));
    
    // In production, validate token with NextAuth
    // For now, attach userId from handshake
    socket.data.userId = socket.handshake.auth.userId || "anonymous";
    next();
  });

  io.on("connection", (socket) => {
    const userId = socket.data.userId;
    logger.info({ userId, socketId: socket.id }, "Party socket connected");

    socket.on("join-party", async (data: { partyId: string; password?: string }) => {
      await handleJoinParty(socket, userId, data.partyId, data.password);
    });

    socket.on("leave-party", async (data: { partyId: string }) => {
      await handleLeaveParty(socket, userId, data.partyId);
    });

    socket.on("party-state-update", async (data: { partyId: string; state: Partial<PartyState> }) => {
      await handleStateUpdate(socket, userId, data.partyId, data.state);
    });

    socket.on("party-heartbeat", (data: { partyId: string; currentTime: number; isPlaying: boolean }) => {
      handleHeartbeat(socket, userId, data.partyId, data);
    });

    socket.on("party-sync-request", (data: { partyId: string }) => {
      handleSyncRequest(socket, userId, data.partyId);
    });

    socket.on("disconnect", () => {
      handleDisconnect(socket, userId);
    });
  });

  // Start heartbeat checker
  setInterval(() => {
    checkHeartbeats(io);
  }, HEARTBEAT_INTERVAL);

  return io;
}

async function handleJoinParty(socket: Socket, userId: string, partyId: string, password?: string) {
  try {
    const party = await prisma.party.findUnique({
      where: { id: partyId },
      include: { participants: true },
    });

    if (!party) {
      socket.emit("party-error", { code: "NOT_FOUND", message: "Party not found" });
      return;
    }

    if (party.password && party.password !== password) {
      socket.emit("party-error", { code: "INVALID_PASSWORD", message: "Invalid password" });
      return;
    }

    if (party.participants.length >= party.maxUsers) {
      socket.emit("party-error", { code: "FULL", message: "Party is full" });
      return;
    }

    // Check if already participant
    let participant = party.participants.find((p) => p.userId === userId);
    if (!participant) {
      participant = await prisma.partyParticipant.create({
        data: { partyId, userId, isSynced: true },
      });
    } else {
      await prisma.partyParticipant.update({
        where: { id: participant.id },
        data: { leftAt: null, isSynced: true },
      });
    }

    const isHost = party.hostId === userId;
    const client: PartyClient = {
      id: socket.id,
      userId,
      partyId,
      socket,
      lastSeen: Date.now(),
      isHost,
    };

    const clients = partyClients.get(partyId) || [];
    clients.push(client);
    partyClients.set(partyId, clients);

    socket.join(partyId);

    // Get current state
    let state = partyStates.get(partyId);
    if (!state) {
      state = {
        currentTime: party.currentTime,
        isPlaying: party.isPlaying,
        mediaId: party.mediaId,
        mediaType: party.mediaType,
        episodeId: party.episodeId ?? undefined,
        updatedAt: Date.now(),
      };
      partyStates.set(partyId, state);
    }

    // Send current state to joining client
    socket.emit("party-state", {
      state,
      participants: clients.map((c) => ({ userId: c.userId, isHost: c.isHost })),
      isHost,
    });

    // Notify others
    socket.to(partyId).emit("party-participant-joined", {
      userId,
      isHost,
      participantCount: clients.length,
    });

    logger.info({ partyId, userId, isHost }, "User joined party");
  } catch (e) {
    logger.error({ err: e, partyId, userId }, "Failed to join party");
    socket.emit("party-error", { code: "SERVER_ERROR", message: "Failed to join party" });
  }
}

async function handleLeaveParty(socket: Socket, userId: string, partyId: string) {
  await removeClientFromParty(socket, userId, partyId, false);
  socket.leave(partyId);
}

function handleHeartbeat(socket: Socket, userId: string, partyId: string, data: { currentTime: number; isPlaying: boolean }) {
  const clients = partyClients.get(partyId);
  if (!clients) return;

  const client = clients.find((c) => c.id === socket.id);
  if (!client) return;

  client.lastSeen = Date.now();

  // Only host can update authoritative state
  if (!client.isHost) return;

  const state = partyStates.get(partyId);
  if (!state) return;

  const drift = Math.abs(data.currentTime - state.currentTime);
  if (drift > DRIFT_THRESHOLD) {
    logger.warn({ partyId, drift, hostTime: state.currentTime, clientTime: data.currentTime }, "Host drift detected");
  }

  state.currentTime = data.currentTime;
  state.isPlaying = data.isPlaying;
  state.updatedAt = Date.now();
  partyStates.set(partyId, state);

  // Broadcast to all except sender
  socket.to(partyId).emit("party-state-update", {
    currentTime: state.currentTime,
    isPlaying: state.isPlaying,
    updatedAt: state.updatedAt,
    source: "host",
  });
}

function handleSyncRequest(socket: Socket, userId: string, partyId: string) {
  const state = partyStates.get(partyId);
  if (!state) return;

  socket.emit("party-state-update", {
    currentTime: state.currentTime,
    isPlaying: state.isPlaying,
    updatedAt: state.updatedAt,
    source: "sync",
  });
}

async function handleStateUpdate(socket: Socket, userId: string, partyId: string, update: Partial<PartyState>) {
  const clients = partyClients.get(partyId);
  if (!clients) return;

  const client = clients.find((c) => c.id === socket.id);
  if (!client || !client.isHost) return; // Only host can update

  const state = partyStates.get(partyId);
  if (!state) return;

  Object.assign(state, update, { updatedAt: Date.now() });
  partyStates.set(partyId, state);

  // Update DB
  prisma.party.update({
    where: { id: partyId },
    data: {
      currentTime: state.currentTime,
      isPlaying: state.isPlaying,
    },
  }).catch((e) => logger.error({ err: e, partyId }, "Failed to persist party state"));

  // Broadcast to all
  socket.to(partyId).emit("party-state-update", {
    ...update,
    updatedAt: state.updatedAt,
    source: "host",
  });
}

async function handleDisconnect(socket: Socket, userId: string) {
  for (const [partyId, clients] of partyClients.entries()) {
    const client = clients.find((c) => c.id === socket.id);
    if (client) {
      await removeClientFromParty(socket, userId, partyId, true);
    }
  }
}

async function removeClientFromParty(socket: Socket, userId: string, partyId: string, isDisconnect: boolean) {
  const clients = partyClients.get(partyId);
  if (!clients) return;

  const idx = clients.findIndex((c) => c.id === socket.id);
  if (idx === -1) return;

  const client = clients[idx];
  if (!client) return;
  clients.splice(idx, 1);

  // Update DB
  await prisma.partyParticipant.updateMany({
    where: { partyId, userId },
    data: { leftAt: new Date() },
  }).catch((e) => logger.error({ err: e, partyId, userId }, "Failed to update participant"));

  // Notify others
  socket.to(partyId).emit("party-participant-left", {
    userId,
    isHost: client.isHost,
    participantCount: clients.length,
  });

  // If host left, transfer host to next participant
  if (client.isHost && clients.length > 0) {
    const newHost = clients[0];
    if (!newHost) return;
    newHost.isHost = true;
    await prisma.party.update({
      where: { id: partyId },
      data: { hostId: newHost.userId },
    }).catch((e) => logger.error({ err: e, partyId }, "Failed to transfer host"));
    
    io.to(partyId).emit("party-host-changed", { newHostId: newHost.userId });
  }

  // Clean up empty parties after timeout
  if (clients.length === 0) {
    setTimeout(() => {
      const remaining = partyClients.get(partyId);
      if (!remaining || remaining.length === 0) {
        partyClients.delete(partyId);
        partyStates.delete(partyId);
      }
    }, 300000); // 5 min grace period
  }
}

function checkHeartbeats(io: SocketIOServer) {
  const now = Date.now();
  for (const [partyId, clients] of partyClients.entries()) {
    for (const client of clients) {
      if (now - client.lastSeen > CLIENT_TIMEOUT) {
        logger.warn({ partyId, userId: client.userId }, "Client heartbeat timeout");
        client.socket.emit("party-error", { code: "TIMEOUT", message: "Connection timeout" });
        client.socket.disconnect();
      }
    }
  }
}

// Need io reference for host transfer
let io: SocketIOServer;
export function setSocketIOServer(server: SocketIOServer) {
  io = server;
}