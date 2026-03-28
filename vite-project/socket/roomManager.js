// socket/roomManager.js
import { randomUUID } from "crypto";
import registerHostEvents from "./hostEvents.js";
import registerPlayerEvents from "./playerEvents.js";

const rooms = new Map();

function toPublicUser(user) {
    return {
        id: user.id,
        username: user.username,
        state: user.state,
        connected: user.connected,
    };
}

function toPublicRoomState(roomId, room) {
    return {
        roomId,
        gameState: room.gameState,
        users: room.users.map(toPublicUser),
    };
}

export function createRoom(roomId, hostId, hostSocket) {
    if (rooms.has(roomId)) {
        return false;
    }

    rooms.set(roomId, {
        hostId,
        hostSocket,
        users: [],
        gameState: {
            phase: "waiting",
            tradingActive: false,
        },
    });

    return true;
}

export function getRoomIds() {
    return Array.from(rooms.keys());
}

function getPublicRooms() {
    return Array.from(rooms.entries()).map(([roomId, room]) => ({
        roomId,
        phase: room?.gameState?.phase || "waiting",
    }));
}

export function joinRoom(roomId, user) {
    const room = rooms.get(roomId);
    if (!room) {
        return { ok: false, reason: "room_not_found" };
    }

    let targetUser = null;
    let isReconnect = false;

    if (user.token) {
        targetUser = room.users.find((u) => u.token === user.token);
    }

    if (targetUser) {
        const prevSocketId = targetUser.id;
        targetUser.id = user.id;
        targetUser.connected = true;
        targetUser.lastSeenAt = Date.now();
        isReconnect = true;

        // 재접속 시 자산을 새 소켓 ID로 이전
        if (prevSocketId !== user.id && room.assets?.[prevSocketId]) {
            room.assets[user.id] = room.assets[prevSocketId];
            delete room.assets[prevSocketId];
        }
    } else {
        const token = user.token || randomUUID();
        targetUser = {
            id: user.id,
            username: user.username,
            token,
            connected: true,
            state: {
                status: "waiting",
                readyAt: null,
                score: 0,
                meta: {},
            },
            lastSeenAt: Date.now(),
        };
        room.users.push(targetUser);

        // 게임 중에 입장한 경우 초기 자산 생성
        if (room.gameState.phase === "playing") {
            room.assets = room.assets || {};
            room.assets[targetUser.id] = {
                money: Math.max(1, Math.floor(Number(room.gameState?.initialMoney || 100000))),
                stocks: { A: 0, B: 0, C: 0, D: 0, E: 0 },
            };
        }
    }

    return {
        ok: true,
        isReconnect,
        user: targetUser,
        publicUser: toPublicUser(targetUser),
        token: targetUser.token,
    };
}

export function leaveRoom(roomId, userId) {
    const room = rooms.get(roomId);
    if (!room) {
        return null;
    }

    const user = room.users.find((u) => u.id === userId);
    if (!user) {
        return null;
    }

    user.connected = false;
    user.lastSeenAt = Date.now();

    room.hostSocket.emit("player_leave", toPublicUser(user));

    return toPublicUser(user);
}

export function removeUserByToken(roomId, token) {
    const room = rooms.get(roomId);
    if (!room) {
        return;
    }

    room.users = room.users.filter((u) => u.token !== token);
}

export function closeRoom(io, roomId, reason = "host_disconnected") {
    const room = rooms.get(roomId);
    if (!room) {
        return false;
    }

    io.to(roomId).emit("room_closed", {
        roomId,
        reason,
    });
    rooms.delete(roomId);
    refreshRoomList(io);
    return true;
}

export function getRoom(roomId) {
    return rooms.get(roomId);
}

export function getRoomState(roomId) {
    const room = rooms.get(roomId);
    if (!room) {
        return null;
    }

    return toPublicRoomState(roomId, room);
}

export function isHostSocket(roomId, socketId) {
    const room = rooms.get(roomId);
    return !!room && room.hostId === socketId;
}

export function refreshRoomList(io) {
    io.emit("refresh_rooms", getPublicRooms());
}

export function registerRoomEvents(io, socket) {
    socket.on("get_rooms", (callback) => {
        callback(true, getPublicRooms());
    });

    socket.on("get_permit", (permitType, roomId = "", username = "", tokenOrCb, maybeCb) => {
        const hasToken = typeof tokenOrCb === "string";
        const playerToken = hasToken ? tokenOrCb : "";
        const res = hasToken ? maybeCb : tokenOrCb;

        if (typeof res !== "function") {
            return;
        }

        if (permitType === "host") {
            const created = createRoom(roomId, socket.id, socket);
            if (!created) {
                res(false, { message: "Room already exists" });
                return;
            }

            socket.join(roomId);

            socket.roomId = roomId;
            socket.role = "host";

            registerHostEvents(io, socket);
            socket.emit("sync_room_state", getRoomState(roomId));
            res(true, { message: "room created", roomId });
            refreshRoomList(io);
            return;
        }

        if (permitType === "player") {
            const joined = joinRoom(roomId, {
                id: socket.id,
                username,
                token: playerToken,
            });

            if (!joined.ok) {
                res(false, { message: "Room not found" });
                return;
            }

            socket.join(roomId);
            socket.roomId = roomId;
            socket.role = "player";
            socket.playerToken = joined.token;

            registerPlayerEvents(io, socket);

            io.to(roomId).emit("player_join", {
                ...joined.publicUser,
                reconnect: joined.isReconnect,
            });
            io.to(roomId).emit("sync_room_state", getRoomState(roomId));

            io.to(roomId).emit("notice", `${username} has joined`);
            console.log(`${username} joined room ${roomId}`);
            refreshRoomList(io);

            res(true, {
                message: "allowed",
                roomId,
                token: joined.token,
                reconnect: joined.isReconnect,
                user: joined.publicUser,
            });
            return;
        }

        res(false, { message: "Unknown permit type" });
    });

    socket.on("request_sync_room_state", (roomId = socket.roomId) => {
        if (!roomId) {
            return;
        }
        socket.emit("sync_room_state", getRoomState(roomId));
    });
}
