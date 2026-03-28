import "./Room.css";
import { useEffect, useState } from "react";
import { create } from "zustand";
import Host from "./components/Host.jsx"

let _roomID = 0;
let _socket = null;
let _username = "";
let _timer_time = 10;

const STATE = {
    READY: "ready",
    WAIT: "wait",
    TRADE: "trade",
};

const roomData = create((set) => ({
    SOCKET: null,
    setSOCKET: (s) => set(() => ({ SOCKET: s })),
    dom: "",
    setDom: () => set((state) => ({ dom: state.dom })),
    users: [], //{username, socketID, userData}
}));

const playerData = create((set) => ({
    stocks: {
        a: 0,
        b: 0,
        c: 0,
        d: 0,
    },
    money: 10000,
}));

const useStore = create((set) => ({
    count: 1,
    inc: () => set((state) => ({ count: state.count + 1 })),
}));

function Counter() {
    const { count, inc } = useStore();
    return (
        <div>
            <span>{count}</span>
            <button onClick={inc}>one up</button>
        </div>
    );
}

export default function Room({ roomID, type = "host", socket, username }) {
    _roomID = roomID;
    _socket = socket;
    _username = username;

    if (_roomID == 0) {
        return <></>;
    }
    if (type == "host") {
        return <Host />;
    } else if (type == "player") {
        return <Player />;
    }
    return (
        <>
            <h1>{roomID}</h1>
        </>
    );
}

// function Host() {
//     const [users, setUsers] = useState([]);
//     // console.log(users);
//     useEffect(() => {
//         // 사용자 참가
//         const handleUserJoined = (id, username) => {
//             console.log(`${username} has joined`);
//             _socket.emit("broadcast_to_clients", `${username} has joined`);

//             setUsers((prev) => [
//                 ...prev,
//                 {
//                     id,
//                     name: username,
//                     state: "wait",
//                 },
//             ]);
//         };

//         // 사용자 퇴장
//         const handleUserDisconnected = (id) => {
//             setUsers((prev) => prev.filter((user) => user.id !== id));
//         };

//         // 사용자 상태 변경
//         const handleUserChangeState = (id = "", state = "wait") => {
//             setUsers((prev) => prev.map((user) => (user.id === id || id === "" ? { ...user, state } : user)));
//         };

//         // 소켓 등록
//         _socket.emit("broadcast_to_clients", "welcome");
//         _socket.on("user_joined", handleUserJoined);
//         _socket.on("user_disconnected", handleUserDisconnected);
//         _socket.on("user_change_state", handleUserChangeState);

//         // ✅ 소켓 이벤트 중복 등록 방지
//         return () => {
//             _socket.off("user_joined", handleUserJoined);
//             _socket.off("user_disconnected", handleUserDisconnected);
//             _socket.off("user_change_state", handleUserChangeState);
//         };
//     }, []);

//     // const {roomID} = roomData();
//     return (
//         <>
//             <h1>HOST</h1>
//             <h1>{_roomID}</h1>
//             <div>
//                 <ul>
//                     {users.map((user) => {
//                         return (
//                             <li key={user.id} className={user.state}>
//                                 {user.name}
//                             </li>
//                         );
//                     })}
//                 </ul>
//             </div>
//             <button
//                 onClick={() => {
//                     setUsers(
//                         users.map((user, index) => {
//                             user.state = "ready";
//                             return user;
//                         }),
//                     );
//                 }}
//             >
//                 준비
//             </button>
//             <button
//                 onClick={() => {
//                     setUsers(
//                         users.map((user, index) => {
//                             user.state = "wait";
//                             return user;
//                         }),
//                     );
//                 }}
//             >
//                 대기
//             </button>
//         </>
//     );
// }

function Player() {
    const [tab, setTab] = useState(<PlayerInfo />);

    useEffect(() => {
        _socket.on("broadcast_from_host", (msg) => {
            console.log(msg);
        });
    }, []);

    // dom += ("test");
    return (
        <>
            <h1>PLAYER</h1>
            <h1>{_roomID}</h1>
            <h2>{_username}</h2>
            <div>
                <button onClick={() => setTab(<PlayerInfo />)}>내 정보</button>
                <button onClick={() => setTab(<TradePost />)}>거래소</button>
            </div>
            <div id="tabConatiner">{tab}</div>
        </>
    );
}

function PlayerInfo() {
    const { stocks, money } = playerData();
    return (
        <>
            <div>
                {Object.keys(stocks).map((c, i) => {
                    return (
                        <h1 key={c}>
                            {c} : {stocks[c]}
                        </h1>
                    );
                })}
                <h1>돈 : {money}</h1>
            </div>
            <Counter />
        </>
    );
}

function TradePost() {
    const [allowed, setAllowed] = useState(false);
    const { stocks, money } = playerData();
    const [plan, setPlan] = useState(stocks);
    // _timer_time = 50;

    useEffect(() => {
        _socket.on("permit_end", () => {
            setPlan(stocks);
            setAllowed(false);
        });

        return () => {
            _socket.off("permit_end");
        };
    }, [stocks]);

    if (allowed) {
        return (
            <div>
                {Object.keys(plan).map((c, i) => {
                    return (
                        <div key={i}>
                            <button
                                onClick={() => {
                                    if (plan[c] == 0) return;
                                    setPlan((prev) => ({
                                        ...prev,
                                        [c]: prev[c] - 1,
                                    }));
                                }}
                            >
                                -
                            </button>

                            <span>
                                {c}({plan[c]})
                            </span>
                            <button
                                onClick={() => {
                                    // if(plan[c]==stocks[c]) return;
                                    setPlan((prev) => ({
                                        ...prev,
                                        [c]: prev[c] + 1,
                                    }));
                                }}
                            >
                                +
                            </button>
                        </div>
                    );
                })}
                <div>{/* {plan} */}</div>
                <Timer />
            </div>
        );
    } else {
        return (
            <div>
                <button
                    onClick={() => {
                        _socket.emit("get_permit", { type: "trade_post", time: _timer_time }, (res) => {
                            if (res) {
                                setAllowed(true);
                            }
                        });
                    }}
                >
                    입장하기
                </button>
            </div>
        );
    }
}

function Timer() {
    // const initial_time = init_time
    const [remain_time, setRemainTime] = useState(_timer_time);

    useEffect(() => {});

    setTimeout(() => {
        setRemainTime(remain_time - 1);
    }, 1000);
    return (
        <>
            <h2>{remain_time}</h2>
        </>
    );
}

function Plan({ current, inc, dec }) {
    return (
        <>
            <button onClick={(e) => inc({})}>-</button>
            <button>+</button>
        </>
    );
}
