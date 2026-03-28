// socket/playerEvents.js
import { leaveRoom, getRoom, getRoomState } from "./roomManager.js";
import { updateUserState } from "./userManager.js";
import registerTradeEvents, { handleTraderDisconnect } from "./tradeEvents.js";

export default function registerPlayerEvents(io, socket) {
    socket.on("ready", () => {
        const room = getRoom(socket.roomId);
        if (!room) {
            return;
        }

        const updated = updateUserState(room, socket.id, {
            status: "ready",
            readyAt: Date.now(),
        });

        if (!updated) {
            return;
        }

        io.to(socket.roomId).emit("player_state_change", {
            id: updated.id,
            username: updated.username,
            state: updated.state,
            connected: updated.connected,
        });
        io.to(socket.roomId).emit("sync_room_state", getRoomState(socket.roomId));
    });

    socket.on("change_state", (statePatch) => {
        const roomId = socket.roomId;
        const room = getRoom(roomId);
        if (!room) {
            console.warn("change_state ignored: room not found", {
                socketId: socket.id,
                roomId,
                statePatch,
            });
            return;
        }

        const updated = updateUserState(room, socket.id, statePatch);
        if (!updated) {
            return;
        }

        io.to(roomId).emit("player_state_change", {
            id: updated.id,
            username: updated.username,
            state: updated.state,
            connected: updated.connected,
        });
        io.to(roomId).emit("sync_room_state", getRoomState(roomId));
    });

    socket.on("request_sync_room_state", () => {
        if (!socket.roomId) {
            return;
        }

        socket.emit("sync_room_state", getRoomState(socket.roomId));
    });

    socket.on("disconnect", () => {
        const room = getRoom(socket.roomId);
        if (room) {
            handleTraderDisconnect(io, socket.id, room, socket.roomId);
        }
        leaveRoom(socket.roomId, socket.id);
    });

    registerTradeEvents(io, socket);
}