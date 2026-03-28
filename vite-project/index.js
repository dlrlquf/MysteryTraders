// index.js
import express from "express";
import http from "http";
import { Server } from "socket.io";
import registerHostEvents from "./socket/hostEvents.js";
import registerPlayerEvents from "./socket/playerEvents.js";
import { registerRoomEvents } from "./socket/roomManager.js";

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: true, // 요청 origin을 그대로 반사 (개발/LAN 환경)
        methods: ["GET", "POST"],
    },
});

io.on("connection", (socket) => {
    console.log("Client connected:", socket.id);
    registerRoomEvents(io, socket);
});

server.listen(3000, () => {
    console.log("✅ Socket server running on port 3000");
});
