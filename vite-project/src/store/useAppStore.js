// store/useAppStore.js
import { create } from "zustand";

export const useAppStore = create((set) => ({
    screen: "join", // join | host | player

    setScreen: (screen) => set({ screen }),
}));