// socket/tradeEvents.js
import { getRoom } from "./roomManager.js";

const EXCHANGE_TIME_LIMIT_MS = 30000;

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

function permitTrader(io, targetSocket, room, roomId) {
    room.exchange.currentTrader = targetSocket.id;
    targetSocket.emit("exchange_permitted", { timeLimit: 30 });

    room.exchange.timerHandle = setTimeout(() => {
        evictCurrentTrader(io, room, roomId);
    }, EXCHANGE_TIME_LIMIT_MS);
}

function evictCurrentTrader(io, room, roomId) {
    const evictedId = room.exchange.currentTrader;
    if (!evictedId) return;

    clearTimeout(room.exchange.timerHandle);
    room.exchange.timerHandle = null;
    room.exchange.currentTrader = null;

    io.to(evictedId).emit("exchange_evicted");

    // 대기열에서 다음 유저 허가
    while (room.exchange.queue.length > 0) {
        const nextId = room.exchange.queue.shift();
        const nextSocket = io.sockets.sockets.get(nextId);
        if (nextSocket) {
            permitTrader(io, nextSocket, room, roomId);
            break;
        }
        // 소켓이 끊겼으면 다음 순번으로
    }
}

export function handleTraderDisconnect(io, socketId, room, roomId) {
    if (!room?.exchange) return;

    if (room.exchange.currentTrader === socketId) {
        evictCurrentTrader(io, room, roomId);
    } else {
        room.exchange.queue = room.exchange.queue.filter((id) => id !== socketId);
    }
}

export default function registerTradeEvents(io, socket) {
    // 자산 조회
    socket.on("get_assets", (callback) => {
        if (typeof callback !== "function") return;
        const room = getRoom(socket.roomId);
        if (!room) { callback(null); return; }
        callback({
            assets: room.assets?.[socket.id] || null,
            stockSupply: room.exchange?.stockSupply || null,
        });
    });

    // 거래소 입장 요청
    socket.on("enter_exchange", (callback) => {
        if (typeof callback !== "function") return;
        const roomId = socket.roomId;
        const room = getRoom(roomId);

        if (!room?.exchange) {
            callback({ ok: false, reason: "exchange_not_open" });
            return;
        }

        if (!room.gameState?.tradingActive) {
            callback({ ok: false, reason: "trading_inactive" });
            return;
        }

        // 이미 입장 중
        if (room.exchange.currentTrader === socket.id) {
            callback({ ok: true, status: "permitted", stockSupply: room.exchange.stockSupply });
            return;
        }

        // 이미 대기열에 있음
        const queuePos = room.exchange.queue.indexOf(socket.id);
        if (queuePos !== -1) {
            callback({ ok: true, status: "queued", position: queuePos + 1, stockSupply: room.exchange.stockSupply });
            return;
        }

        if (!room.exchange.currentTrader) {
            // 빈 거래소 - 즉시 허가
            permitTrader(io, socket, room, roomId);
            callback({ ok: true, status: "permitted", stockSupply: room.exchange.stockSupply });
        } else {
            // 대기열 추가
            room.exchange.queue.push(socket.id);
            callback({ ok: true, status: "queued", position: room.exchange.queue.length, stockSupply: room.exchange.stockSupply });
        }
    });

    // 거래소 퇴장
    socket.on("leave_exchange", () => {
        const roomId = socket.roomId;
        const room = getRoom(roomId);
        if (!room?.exchange) return;

        if (room.exchange.currentTrader === socket.id) {
            evictCurrentTrader(io, room, roomId);
        } else {
            room.exchange.queue = room.exchange.queue.filter((id) => id !== socket.id);
        }
    });

    // 주식 매수
    socket.on("buy_stock", ({ company, quantity }, callback) => {
        if (typeof callback !== "function") return;
        const room = getRoom(socket.roomId);
        if (!room) { callback({ ok: false, reason: "room_not_found" }); return; }

        if (!room.gameState?.tradingActive) {
            callback({ ok: false, reason: "trading_inactive" });
            return;
        }

        if (room.exchange?.currentTrader !== socket.id) {
            callback({ ok: false, reason: "not_in_exchange" });
            return;
        }

        const assets = room.assets?.[socket.id];
        if (!assets) { callback({ ok: false, reason: "no_assets" }); return; }

        const price = room.exchange?.currentPrices?.[company];
        if (price === undefined) { callback({ ok: false, reason: "price_not_available" }); return; }

        const stockSupply = room.exchange?.stockSupply?.[company];
        if (stockSupply === undefined) { callback({ ok: false, reason: "stock_supply_not_available" }); return; }

        const qty = Math.floor(Number(quantity));
        if (qty <= 0) { callback({ ok: false, reason: "invalid_quantity" }); return; }

        if (stockSupply < qty) {
            callback({ ok: false, reason: "insufficient_market_stocks" });
            return;
        }

        const totalCost = price * qty;
        if (assets.money < totalCost) {
            callback({ ok: false, reason: "insufficient_funds" });
            return;
        }

        assets.money -= totalCost;
        assets.stocks[company] = (assets.stocks[company] || 0) + qty;
        room.exchange.stockSupply[company] -= qty;
        emitHostAssetsSnapshot(room);
        callback({ ok: true, assets, stockSupply: room.exchange.stockSupply });
    });

    // 주식 매도
    socket.on("sell_stock", ({ company, quantity }, callback) => {
        if (typeof callback !== "function") return;
        const room = getRoom(socket.roomId);
        if (!room) { callback({ ok: false, reason: "room_not_found" }); return; }

        if (!room.gameState?.tradingActive) {
            callback({ ok: false, reason: "trading_inactive" });
            return;
        }

        if (room.exchange?.currentTrader !== socket.id) {
            callback({ ok: false, reason: "not_in_exchange" });
            return;
        }

        const assets = room.assets?.[socket.id];
        if (!assets) { callback({ ok: false, reason: "no_assets" }); return; }

        const price = room.exchange?.currentPrices?.[company];
        if (price === undefined) { callback({ ok: false, reason: "price_not_available" }); return; }

        const stockSupply = room.exchange?.stockSupply?.[company];
        if (stockSupply === undefined) { callback({ ok: false, reason: "stock_supply_not_available" }); return; }

        const qty = Math.floor(Number(quantity));
        if (qty <= 0) { callback({ ok: false, reason: "invalid_quantity" }); return; }

        if ((assets.stocks[company] || 0) < qty) {
            callback({ ok: false, reason: "insufficient_stocks" });
            return;
        }

        assets.money += price * qty;
        assets.stocks[company] -= qty;
        room.exchange.stockSupply[company] += qty;
        emitHostAssetsSnapshot(room);
        callback({ ok: true, assets, stockSupply: room.exchange.stockSupply });
    });
}
