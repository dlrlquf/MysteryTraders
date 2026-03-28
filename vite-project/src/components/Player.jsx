// components/Player.jsx
import { useEffect, useState } from "react";
import usePlayerSocket, * as playerSocket from "../hooks/usePlayerSocket";
import Exchange from "./Exchange";
import Card from "./Card";
import socket from "../socket/socket";
import { useRoomStore } from "../store/useRoomStore";
import { useGameStore } from "../store/useGameStore";
import '../css/Player.css'

const COMPANIES = ["A", "B", "C", "D", "E"];

export default function Player() {
    usePlayerSocket();
    const roomId = useRoomStore((s) => s.roomId);
    const phase = useGameStore((s) => s.phase);
    const tradingActive = useGameStore((s) => s.tradingActive);
    const priceHints = useGameStore((s) => s.priceHints);
    const [connected, setConnected] = useState(socket.connected);
    const [assets, setAssets] = useState(null);
    const [stockSupply, setStockSupply] = useState(null);
    const [exchangeStatus, setExchangeStatus] = useState(null); // null | "queued" | "permitted"
    const [queuePosition, setQueuePosition] = useState(0);

    useEffect(() => {
        playerSocket.request_sync_room_state();
    }, []);

    // 게임 시작 시 초기 자산 로드
    useEffect(() => {
        if (phase === "playing") {
            playerSocket.get_assets((data) => {
                setAssets(data?.assets || null);
                setStockSupply(data?.stockSupply || null);
            });
        } else {
            setAssets(null);
            setStockSupply(null);
            setExchangeStatus(null);
            setQueuePosition(0);
        }
    }, [phase]);

    // 거래소 서버 이벤트 수신
    useEffect(() => {
        socket.on("exchange_permitted", () => {
            setExchangeStatus("permitted");
        });
        socket.on("exchange_evicted", () => {
            setExchangeStatus(null);
            setQueuePosition(0);
        });
        return () => {
            socket.off("exchange_permitted");
            socket.off("exchange_evicted");
        };
    }, []);

    useEffect(() => {
        if (!tradingActive) {
            setExchangeStatus(null);
            setQueuePosition(0);
        }
    }, [tradingActive]);

    const refreshAssets = () => {
        playerSocket.get_assets((data) => {
            setAssets(data?.assets || null);
            setStockSupply(data?.stockSupply || null);
        });
    };

    const enterExchange = () => {
        playerSocket.enter_exchange((res) => {
            if (!res.ok) return;
            setStockSupply(res.stockSupply || null);
            if (res.status === "permitted") {
                setExchangeStatus("permitted");
            } else if (res.status === "queued") {
                setExchangeStatus("queued");
                setQueuePosition(res.position);
            }
        });
    };

    const onReady = () => {
        playerSocket.set_ready();
    };

    const onWaiting = () => {
        playerSocket.set_player_state({ status: "waiting" });
    };

    const disconnect = () => {
        socket.disconnect();
        setConnected(false);
    }

    const reconnect = () => {
        socket.connect();
        setConnected(true);
    }

    return (
        <>
            <h1>PLAYER</h1>
            <p>room: {roomId}</p>

            {(phase === "waiting" || phase === "result") && (
                <div>
                    <button onClick={onReady}>준비</button>
                    <button onClick={onWaiting}>대기</button>
                    {socket.connected ? (
                        <button onClick={disconnect}>소켓 연결 끊기</button>
                    ) : (
                        <button onClick={reconnect}>소켓 연결하기</button>
                    )}
                </div>
            )}

            {phase === "playing" && (
                <div className="player-game">
                    {tradingActive && (
                        <div className="player-info-panel">
                            <h3>전달받은 가격 정보</h3>
                            {priceHints.length === 0 ? (
                                <p className="player-info-empty">아직 전달된 정보가 없습니다.</p>
                            ) : (
                                <div className="player-info-cards">
                                    {priceHints.map((hint, index) => (
                                        <Card key={`${hint.company}-${hint.time}-${index}`} hint={hint} />
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* 자산 정보 */}
                    <div className="player-assets">
                        <div className="assets-header">
                            <h3>내 자산</h3>
                            <button className="refresh-btn" onClick={refreshAssets}>갱신</button>
                        </div>
                        <div className="assets-money-display">
                            💰 현금: {assets?.money?.toLocaleString() ?? "-"}원
                        </div>
                        <div className="assets-stocks-display">
                            {COMPANIES.map((c) => (
                                <span key={c} className="stock-chip">
                                    {c}: {assets?.stocks?.[c] ?? 0}주
                                </span>
                            ))}
                        </div>
                    </div>

                    {/* 거래소 입장 UI */}
                    {!tradingActive && (
                        <div className="exchange-queue-info">거래 시작 전입니다. 호스트가 거래를 시작하면 입장할 수 있습니다.</div>
                    )}
                    {tradingActive && exchangeStatus === null && (
                        <button className="enter-exchange-btn" onClick={enterExchange}>
                            🏦 거래소 입장
                        </button>
                    )}
                    {tradingActive && exchangeStatus === "queued" && (
                        <div className="exchange-queue-info">
                            ⏳ 거래소 대기 중... ({queuePosition}번째)
                            <button
                                className="cancel-queue-btn"
                                onClick={() => {
                                    playerSocket.leave_exchange();
                                    setExchangeStatus(null);
                                    setQueuePosition(0);
                                }}
                            >
                                대기 취소
                            </button>
                        </div>
                    )}
                    {tradingActive && exchangeStatus === "permitted" && (
                        <Exchange
                            assets={assets}
                            stockSupply={stockSupply}
                            onLeave={() => { setExchangeStatus(null); setQueuePosition(0); }}
                            onAssetsUpdate={(newAssets) => setAssets(newAssets)}
                            onStockSupplyUpdate={(newStockSupply) => setStockSupply(newStockSupply)}
                        />
                    )}
                </div>
            )}
        </>
    );
}