import { useEffect, useState } from "react";
import socket from "../socket/socket";
import { useAppStore } from "../store/useAppStore";
import { useRoomStore } from "../store/useRoomStore";
import "../css/Join.css";

export default function Join() {
    const setScreen = useAppStore((s) => s.setScreen);
    const setRoom = useRoomStore((s) => s.setRoom);
    const setPlayerToken = useRoomStore((s) => s.setPlayerToken);

    const [rooms, setRooms] = useState([]);
    const [num_input, setNumInput] = useState("");
    const [name_input, setNameInput] = useState("");

    // ✅ 방번호 에러 여부
    const isRoomNumberValid = /^[0-9]{6}$/.test(num_input);

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const roomIdFromQuery = (params.get("roomId") || "").replace(/[^0-9]/g, "").slice(0, 6);

        if (roomIdFromQuery.length > 0) {
            setNumInput(roomIdFromQuery);
        }

        getRooms();
        setNameInput(
            "Player" +
                Math.floor(Math.random() * 1000)
                    .toString()
                    .padStart(3, "0"),
        );

        const handleRefreshRooms = (nextRooms) => {
            if (socket.role === "host" || socket.role === "player") {
                return;
            }
            setRooms(nextRooms || []);
        };

        socket.on("refresh_rooms", handleRefreshRooms);

        return () => {
            socket.off("refresh_rooms", handleRefreshRooms);
        };
    }, []);

    const getRooms = () => {
        socket.emit("get_rooms", (res, data) => {
            console.log("available rooms:", data);
            setRooms(data || []);
        });
    };

    const createRoom = () => {
        const roomId = Math.floor(Math.random() * 999999)
            .toString()
            .padStart(6, "0");

        setRoom(roomId, true);
        console.log("try get permit of host");
        socket.emit("get_permit", "host", roomId, "Host", (res, data) => {
            console.log(data?.message || data);
            if (!res) {
                return;
            }

            socket.emit("request_sync_room_state", roomId);
            setScreen("host");
        });
    };

    const joinRoom = (roomId, username) => {
        console.log("try get permit of player");
        const existingToken = localStorage.getItem(username) || "";

        socket.emit("get_permit", "player", roomId, username, existingToken, (res, data) => {
            console.log(data?.message || data);
            if (!res) {
                return false;
            }

            if (data?.token) {
                localStorage.setItem(username, data.token);
                setPlayerToken(data.token);
            }

            setRoom(roomId, false);
            socket.emit("request_sync_room_state", roomId);
            setScreen("player");
        });
    };

    const handleRoomInput = (e) => {
        // ✅ 숫자만 입력되도록 제한
        const value = e.target.value.replace(/[^0-9]/g, "");
        setNumInput(value);
    };

    return (
        <div className="join-container">
            <input
                className="join-input"
                type="text"
                placeholder="이름 입력"
                value={name_input}
                onChange={(e) => setNameInput(e.target.value)}
            />

            <input
                className="join-input"
                type="text"
                placeholder="방 번호 (6자리)"
                maxLength={6}
                value={num_input}
                onChange={handleRoomInput}
            />

            {!isRoomNumberValid && num_input.length > 0 && (
                <span className="error-text">방 번호는 6자리 숫자여야 합니다.</span>
            )}

            <button className="join-button create-room-btn" onClick={createRoom}>
                방 만들기
            </button>

            <button
                className="join-button"
                onClick={() => joinRoom(num_input, name_input)}
                disabled={!name_input || !isRoomNumberValid}
            >
                입장
            </button>

            <div className="available-rooms">
                {rooms.map((room) => {
                    const roomId = typeof room === "string" ? room : room?.roomId;
                    const isPlaying = typeof room === "object" && room?.phase === "playing";

                    return (
                    <button
                        className="join-button"
                        key={roomId}
                        onClick={() => joinRoom(roomId, name_input)}
                        disabled={isPlaying}
                        title={isPlaying ? "게임 진행 중인 방은 입장할 수 없습니다." : ""}
                    >
                        {roomId}{isPlaying ? " (진행 중)" : ""}
                    </button>
                    );
                })}
            </div>
        </div>
    );
}
