// hooks/useHostSocket.js
import { useEffect } from "react";
import socket from "../socket/socket";
import { useUsersStore } from "../store/useUsersStore";
import usePublicSocket from "./usePublicSocket";

export function game_end(){
    socket.emit("game_end");
}


export default function useHostSocket() {
    usePublicSocket();

    const addUser = useUsersStore((s) => s.addUser);
    const removeUser = useUsersStore((s) => s.removeUser);
    const updateState = useUsersStore((s) => s.updateState);
    const setUsersAssets = useUsersStore((s) => s.setUsersAssets);

    useEffect(() => {
        socket.on("player_join", (user) => {
            console.log(user);
            addUser(user);
        });

        socket.on("player_leave", (user) => {
            if (user?.id) {
                removeUser(user.id);
            }
        });

        socket.on("player_state_change", (user) => {
            if (!user?.id) {
                return;
            }
            updateState(user.id, user.state);
        });

        socket.on("host_assets_snapshot", (assetRows) => {
            setUsersAssets(assetRows || []);
        });

        return () => {
            socket.off("player_join");
            socket.off("player_leave");
            socket.off("player_state_change");
            socket.off("host_assets_snapshot");
        };
    }, [addUser, removeUser, setUsersAssets, updateState]);
}
