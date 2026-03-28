// store/useUsersStore.js
import { create } from "zustand";

export const useUsersStore = create(set => ({
    users: [],

    setUsers: users => set({ users }),

    setUsersAssets: assetRows => set(state => ({
        users: state.users.map(user => {
            const assetRow = assetRows.find(row => row.id === user.id);
            return assetRow ? { ...user, assets: assetRow.assets } : user;
        }),
    })),

    setUserAssets: (id, assets) => set(state => ({
        users: state.users.map(user => (user.id === id ? { ...user, assets } : user)),
    })),

    addUser: user => set(state => {
        const exists = state.users.some(u => u.id === user.id);
        if (exists) {
            return {
                users: state.users.map(u => (u.id === user.id ? { ...u, ...user } : u)),
            };
        }

        return {
            users: [...state.users, user],
        };
    }),

    removeUser: id => set(state => ({
        users: state.users.filter(u => u.id !== id),
    })),

    upsertUserById: (id, userPatch) => set(state => {
        const exists = state.users.some(u => u.id === id);
        if (!exists) {
            return {
                users: [...state.users, { id, ...userPatch }],
            };
        }

        return {
            users: state.users.map(u => (u.id === id ? { ...u, ...userPatch } : u)),
        };
    }),

    updateState: (id, userState) => set(state => ({
        users: state.users.map(u =>
            u.id === id
                ? { ...u, state: { ...(u.state || {}), ...(userState || {}) } }
                : u
        ),
    })),
}));