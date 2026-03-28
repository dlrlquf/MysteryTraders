// socket/userManager.js
const DEFAULT_USER_STATE = {
    status: "waiting",
    readyAt: null,
    score: 0,
    meta: {},
};

function normalizeStatePatch(newState) {
    if (!newState || typeof newState !== "object") {
        return { status: "waiting" };
    }

    const patch = { ...newState };
    if (typeof patch.status !== "string") {
        patch.status = "waiting";
    }
    if (patch.meta && typeof patch.meta !== "object") {
        patch.meta = {};
    }

    return patch;
}

export function updateUserState(room, userId, newState) {
    const user = room.users.find((u) => u.id === userId);
    if (!user) {
        return null;
    }

    const patch = normalizeStatePatch(newState);
    user.state = {
        ...DEFAULT_USER_STATE,
        ...(user.state || {}),
        ...patch,
    };

    return user;
}