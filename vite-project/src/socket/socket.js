// socket.js
import { io } from "socket.io-client";

// VITE_SOCKET_URL 미설정 시 현재 페이지와 같은 호스트로 연결 (Vite 프록시 경유)
const socket = io(import.meta.env.VITE_SOCKET_URL || "", {
    autoConnect: true,
});

export default socket;