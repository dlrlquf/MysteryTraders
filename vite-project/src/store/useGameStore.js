// store/useGameStore.js
import { create } from "zustand";

export const useGameStore = create(set => ({
    phase: "waiting", // waiting → playing → result
    turn: 0,
    data: {},
    result: null,
    currentPrices: {},
    tradingActive: false,
    priceHints: [],

    setPhase: phase => set({ phase }),
    setTurn: turn => set({ turn }),
    setGameData: data => set({ data }),
    setResult: result => set({ result }),
    setCurrentPrices: prices => set({ currentPrices: prices }),
    setTradingActive: tradingActive => set({ tradingActive }),
    clearPriceHints: () => set({ priceHints: [] }),
    addPriceHints: (hints) => set(state => ({
        priceHints: [...(state.priceHints || []), ...(Array.isArray(hints) ? hints : [])],
    })),
    syncFromRoomState: roomState => set({
        phase: roomState?.gameState?.phase || "waiting",
        turn: roomState?.gameState?.turn || 0,
        result: roomState?.gameState?.result || null,
        tradingActive: !!roomState?.gameState?.tradingActive,
    }),
}));