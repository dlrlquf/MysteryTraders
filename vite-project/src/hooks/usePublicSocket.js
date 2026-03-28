import { useEffect } from "react";
import socket from "../socket/socket";
import { useGameStore } from "../store/useGameStore";
import { useUsersStore } from "../store/useUsersStore";

export default function usePublicSocket() {
    useEffect(() => {
        socket.on("notice", (msg) => {
            console.log(msg);
        });

        socket.on("sync_room_state", (roomState) => {
            useUsersStore.getState().setUsers(roomState?.users || []);
            useGameStore.getState().syncFromRoomState(roomState);
        });

        socket.on("game_started", ({ gameState }) => {
            useGameStore.getState().setPhase(gameState?.phase || "playing");
            useGameStore.getState().clearPriceHints();
        });

        socket.on("game_over", (payload = {}) => {
            useGameStore.getState().setPhase("result");
            useGameStore.getState().setResult(payload?.result || null);
            useGameStore.getState().clearPriceHints();
        });

        socket.on("room_closed", ({ reason }) => {
            alert(`방이 닫혔습니다. (reason: ${reason})`);
            window.location.href = "/";
        });

        socket.on("prices_updated", ({ prices }) => {
            useGameStore.getState().setCurrentPrices(prices);
        });

        socket.on("price_info_shared", (infos) => {
            useGameStore.getState().addPriceHints(infos);
        });

        return () => {
            socket.off("notice");
            socket.off("sync_room_state");
            socket.off("game_started");
            socket.off("game_over");
            socket.off("room_closed");
            socket.off("prices_updated");
            socket.off("price_info_shared");
        };
    }, []);
}