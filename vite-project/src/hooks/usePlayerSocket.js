// hooks/usePlayerSocket.js
import socket from "../socket/socket";
import usePublicSocket from "./usePublicSocket";

export default function usePlayerSocket() {
    usePublicSocket();
}

function set_ready() {
    socket.emit("ready");
}

function set_player_state(statePatch) {
    socket.emit("change_state", statePatch);
}

function request_sync_room_state() {
    socket.emit("request_sync_room_state");
}

function get_assets(callback) {
    socket.emit("get_assets", callback);
}

function enter_exchange(callback) {
    socket.emit("enter_exchange", callback);
}

function leave_exchange() {
    socket.emit("leave_exchange");
}

function buy_stock(company, quantity, callback) {
    socket.emit("buy_stock", { company, quantity }, callback);
}

function sell_stock(company, quantity, callback) {
    socket.emit("sell_stock", { company, quantity }, callback);
}

export { request_sync_room_state, set_player_state, set_ready, get_assets, enter_exchange, leave_exchange, buy_stock, sell_stock };
