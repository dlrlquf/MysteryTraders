// socket/hostEvents.js
import { closeRoom, getRoom, getRoomState, isHostSocket, refreshRoomList } from "./roomManager.js";

function emitHostAssetsSnapshot(room) {
    if (!room?.hostSocket) {
        return;
    }

    room.hostSocket.emit(
        "host_assets_snapshot",
        room.users.map((user) => ({
            id: user.id,
            username: user.username,
            assets: room.assets?.[user.id] || null,
        })),
    );
}

function setTradingActive(io, room, roomId, tradingActive) {
    room.gameState.tradingActive = tradingActive;

    if (!tradingActive && room.exchange) {
        if (room.exchange.timerHandle) {
            clearTimeout(room.exchange.timerHandle);
            room.exchange.timerHandle = null;
        }

        if (room.exchange.currentTrader) {
            io.to(room.exchange.currentTrader).emit("exchange_evicted");
            room.exchange.currentTrader = null;
        }

        room.exchange.queue = [];
    }

    io.to(roomId).emit("sync_room_state", getRoomState(roomId));
}

export default function registerHostEvents(io, socket) {
    socket.on("game_over", (payload = {}) => {
        const roomId = socket.roomId;
        const room = getRoom(roomId);
        if (!room || !isHostSocket(roomId, socket.id)) {
            return;
        }

        // 서버는 연결/검증 최소 상태만 유지하고, 결과 payload는 브로드캐스트로만 전달한다.
        room.gameState.phase = "result";
        room.gameState.tradingActive = false;

        io.to(roomId).emit("game_over", {
            roomId,
            gameState: room.gameState,
            reason: payload.reason || "host_ended",
            result: payload.result || null,
        });
        io.to(roomId).emit("sync_room_state", getRoomState(roomId));
    });

    socket.on("start_game", (payload = socket.roomId) => {
        const roomId = typeof payload === "string" ? payload : payload?.roomId || socket.roomId;
        const initialMoney = payload.config?.initialMoney || 100000;
        const companyStockTotal = payload.config?.companyStockTotal || 20;
        const initialStockPrice = payload.config?.initialStockPrice || 20000;
        const room = getRoom(roomId);
        if (!room || !isHostSocket(roomId, socket.id)) {
            return;
        }
        if (room.gameState.phase !== "waiting") {
            return;
        }

        room.gameState.phase = "playing";
        room.gameState.tradingActive = false;
        room.gameState.initialMoney = initialMoney;
        room.gameState.companyStockTotal = companyStockTotal;

        // 모든 플레이어 초기 자산 세팅
        room.assets = {};
        for (const user of room.users) {
            room.assets[user.id] = {
                money: initialMoney,
                stocks: { A: 0, B: 0, C: 0, D: 0, E: 0 },
            };
        }

        // 거래소 초기화
        room.exchange = {
            currentTrader: null,
            queue: [],
            timerHandle: null,
            currentPrices: {
                A: initialStockPrice,
                B: initialStockPrice,
                C: initialStockPrice,
                D: initialStockPrice,
                E: initialStockPrice,
            },
            stockSupply: {
                A: companyStockTotal,
                B: companyStockTotal,
                C: companyStockTotal,
                D: companyStockTotal,
                E: companyStockTotal,
            },
        };

        io.to(roomId).emit("game_started", {
            roomId,
            gameState: room.gameState,
        });
        io.to(roomId).emit("sync_room_state", getRoomState(roomId));
        emitHostAssetsSnapshot(room);
        console.log("Game started:", roomId);
    });

    socket.on("set_trading_active", ({ tradingActive }) => {
        const roomId = socket.roomId;
        const room = getRoom(roomId);
        if (!room || !isHostSocket(roomId, socket.id)) {
            return;
        }

        setTradingActive(io, room, roomId, !!tradingActive);
    });

    socket.on("share_price_info", ({ recipients }) => {
        const roomId = socket.roomId;
        const room = getRoom(roomId);
        if (!room || !isHostSocket(roomId, socket.id)) {
            return;
        }

        if (room.gameState?.phase !== "playing") {
            return;
        }

        if (!Array.isArray(recipients) || recipients.length === 0) {
            return;
        }

        const connectedPlayerIds = new Set(
            room.users
                .filter((u) => u.connected && u.id !== room.hostId)
                .map((u) => u.id)
        );

        for (const { id, infos } of recipients) {
            if (!connectedPlayerIds.has(id)) continue;
            const infoList = Array.isArray(infos) ? infos.slice(0, 3) : [];
            if (infoList.length === 0) continue;
            io.to(id).emit("price_info_shared", infoList);
        }
    });

    // 호스트 Board가 시간대 변경 시 가격 정보 브로드캐스트
    socket.on("update_prices", ({ prices, currentTime }) => {
        const room = getRoom(socket.roomId);
        if (!room?.exchange) return;
        room.exchange.currentPrices = prices;
        io.to(socket.roomId).emit("prices_updated", { prices, currentTime });
    });

    socket.on("request_sync_room_state", () => {
        if (!socket.roomId) {
            return;
        }

        socket.emit("sync_room_state", getRoomState(socket.roomId));
    });

    socket.on("disconnect", () => {
        console.log("game_end received from socket:", socket.id);
        if (socket.role !== "host" || !socket.roomId) {
            return;
        }
        closeRoom(io, socket.roomId, "host_ended");
    });
}
