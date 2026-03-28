// store/useRoomStore.js
import { create } from "zustand";

export const useRoomStore = create(set => ({
    roomId: "",
    isHost: false,
    playerToken: "",

    setRoom: (roomId, isHost) => set({ roomId, isHost }),
    setPlayerToken: (playerToken) => set({ playerToken }),
}));