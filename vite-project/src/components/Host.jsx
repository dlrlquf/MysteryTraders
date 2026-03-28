// components/Host.jsx
import useHostSocket from "../hooks/useHostSocket";
import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { useUsersStore } from "../store/useUsersStore";
import { useRoomStore } from "../store/useRoomStore";
import { useGameStore } from "../store/useGameStore";
import Board from "./Board";
import "../css/Host.css";
import socket from "../socket/socket";

export default function Host() {
    useHostSocket();
    const users = useUsersStore((s) => s.users);
    const roomId = useRoomStore((s) => s.roomId);
    const phase = useGameStore((s) => s.phase);
    const [copyMessage, setCopyMessage] = useState("");
    const [priceConfig, setPriceConfig] = useState({
        minPriceChange: 1000,
        maxPriceChange: 10000,
        priceUnit: 1000,
        initialMoney: 100000,
        companyStockTotal: 20,
        initialStockPrice: 20000,
    });

    const normalizedMin = Math.max(
        priceConfig.priceUnit,
        Math.floor(Number(priceConfig.minPriceChange || 0) / priceConfig.priceUnit) * priceConfig.priceUnit,
    );
    const normalizedMax = Math.max(
        normalizedMin,
        Math.floor(Number(priceConfig.maxPriceChange || 0) / priceConfig.priceUnit) * priceConfig.priceUnit,
    );
    const normalizedInitialMoney = Math.max(1, Math.floor(Number(priceConfig.initialMoney || 0)));
    const normalizedCompanyStockTotal = Math.max(1, Math.floor(Number(priceConfig.companyStockTotal || 0)));
    const joinBaseUrl = (
        import.meta.env.VITE_PUBLIC_JOIN_BASE_URL ||
        `${window.location.protocol}//183.96.56.163${window.location.port ? `:${1112}` : ""}`
    ).replace(/\/$/, "");
    const joinUrl = `${joinBaseUrl}/?roomId=${encodeURIComponent(roomId)}`;

    const startGame = () => {
        socket.emit("start_game", {
            roomId,
            initialMoney: normalizedInitialMoney,
            companyStockTotal: normalizedCompanyStockTotal,
            config: priceConfig,
        });
    };

    const endGame = () => {
        socket.emit("game_end");
    };

    const copyJoinUrl = async () => {
        try {
            await navigator.clipboard.writeText(joinUrl);
            setCopyMessage("링크 복사 완료");
            setTimeout(() => setCopyMessage(""), 2000);
        } catch {
            setCopyMessage("복사 실패");
            setTimeout(() => setCopyMessage(""), 2000);
        }
    };

    return (
        <>
            <h1>방 번호: {roomId}</h1>
            {phase === "waiting" && (
                <div className="host-qr-panel">
                    {/* <p className="host-qr-title">QR로 바로 접속</p> */}
                    <QRCodeSVG value={joinUrl} size={180} includeMargin />
                    {/* <a className="host-join-link" href={joinUrl} target="_blank" rel="noreferrer">
                        {joinUrl}
                </a>
                <button className="host-copy-button" onClick={copyJoinUrl}>
                    초대 링크 복사
                </button>
                {copyMessage && <p className="host-copy-message">{copyMessage}</p>} */}
            </div>)
}
            {/* <p>phase: {phase}</p> */}

            {/* 게임 중이면 Board 렌더링 */}
            {phase === "playing" && <Board variationCount={40} priceConfig={priceConfig} />}

            {/* 게임 시작 전 플레이어 목록 */}
            {(phase === "waiting" || phase === "result") && (
                <div>
                    <div className="host-settings-panel">
                        <h3>게임 사전 설정</h3>
                        <div className="host-settings-grid">
                            <label>
                                최소금액
                                <input
                                    type="number"
                                    min={1}
                                    value={priceConfig.minPriceChange}
                                    onChange={(e) =>
                                        setPriceConfig((prev) => ({
                                            ...prev,
                                            minPriceChange: Math.max(1, Number(e.target.value) || 1),
                                        }))
                                    }
                                    onBlur={() => {
                                        setPriceConfig((prev) => ({
                                            ...prev,
                                            minPriceChange: normalizedMin,
                                            maxPriceChange: normalizedMax,
                                        }));
                                    }}
                                />
                            </label>
                            <label>
                                최대금액
                                <input
                                    type="number"
                                    min={1}
                                    value={priceConfig.maxPriceChange}
                                    onChange={(e) =>
                                        setPriceConfig((prev) => ({
                                            ...prev,
                                            maxPriceChange: Math.max(1, Number(e.target.value) || 1),
                                        }))
                                    }
                                    onBlur={() => {
                                        setPriceConfig((prev) => ({
                                            ...prev,
                                            minPriceChange: normalizedMin,
                                            maxPriceChange: normalizedMax,
                                        }));
                                    }}
                                />
                            </label>
                            <label>
                                최소단위
                                <select
                                    value={priceConfig.priceUnit}
                                    onChange={(e) =>
                                        setPriceConfig((prev) => ({
                                            ...prev,
                                            priceUnit: Number(e.target.value),
                                            initialMoney: e.target.value * 10,
                                            minPriceChange: e.target.value,
                                            maxPriceChange: e.target.value * 10,
                                            initialStockPrice : e.target.value * 2,
                                        }))
                                    }
                                >
                                    <option value={1}>1원 단위</option>
                                    <option value={10}>10원 단위</option>
                                    <option value={100}>100원 단위</option>
                                    <option value={1000}>1000원 단위</option>
                                </select>
                            </label>
                            <label>
                                초기자금
                                <input
                                    type="number"
                                    min={1}
                                    value={priceConfig.initialMoney}
                                    onChange={(e) =>
                                        setPriceConfig((prev) => ({
                                            ...prev,
                                            initialMoney: Math.max(1, Number(e.target.value) || 1),
                                        }))
                                    }
                                />
                            </label>
                            <label>
                                주식 상한
                                <input
                                    type="number"
                                    min={1}
                                    value={priceConfig.companyStockTotal}
                                    onChange={(e) =>
                                        setPriceConfig((prev) => ({
                                            ...prev,
                                            companyStockTotal: Math.max(1, Number(e.target.value) || 1),
                                        }))
                                    }
                                />
                            </label>
                            <label>
                                주식 초기 가격
                                <input
                                    type="number"
                                    min={1}
                                    value={priceConfig.initialStockPrice}
                                    onChange={(e) =>
                                        setPriceConfig((prev) => ({
                                            ...prev,
                                            initialStockPrice: Math.max(1, Number(e.target.value) || 1),
                                        }))
                                    }
                                />
                            </label>
                        </div>
                        <p className="host-settings-preview">
                            예상 변동 금액 범위: ±{normalizedMin.toLocaleString()}원 ~ ±{normalizedMax.toLocaleString()}
                            원 (단위 {priceConfig.priceUnit.toLocaleString()}원)
                        </p>
                    </div>

                    {/* <Profile info={{ userId: "test" }} /> */}
                    <ul>
                        {users.map((u) => (
                            <li key={u.id} className={u.state?.status || "waiting"}>
                                {u.username} ({u.state?.status || "waiting"})
                            </li>
                        ))}
                    </ul>

                    <button onClick={startGame} disabled={phase !== "waiting"}>
                        게임 시작
                    </button>
                    <button onClick={endGame} disabled={phase === "result"}>
                        게임 종료
                    </button>
                </div>
            )}
        </>
    );
}
