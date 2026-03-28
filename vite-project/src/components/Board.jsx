// components/Board.jsx
import { useEffect, useRef, useState } from "react";
import { generatePriceTable, getPricesAtTime } from "../utils/priceTable";
import socket from "../socket/socket";
import { useUsersStore } from "../store/useUsersStore";
import "../css/Board.css";

const SPEED_OPTIONS = [1, 2, 5, 10, 30, 60];
const START_SECONDS = 3600; // 1:00:00
const END_SECONDS = 7200;   // 2:00:00
const TOTAL_SECONDS = END_SECONDS - START_SECONDS; // 게임 진행 구간 (1시간)

function formatTime(seconds) {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function Board({ variationCount = 20, priceConfig }) {
    const users = useUsersStore((s) => s.users);
    const [priceTable, setPriceTable] = useState(null);
    const [variations, setVariations] = useState([]);
    const [elapsedSeconds, setElapsedSeconds] = useState(0);
    const [isRunning, setIsRunning] = useState(false);
    const [speedMultiplier, setSpeedMultiplier] = useState(1);
    const [showAssetsBoard, setShowAssetsBoard] = useState(false);
    const intervalRef = useRef(null);

    useEffect(() => {
        const { priceTable: table, variations: vars } = generatePriceTable(variationCount, priceConfig);
        setPriceTable(table);
        setVariations(vars);
    }, [variationCount, priceConfig]);

    useEffect(() => {
        if (!isRunning) return;

        intervalRef.current = setInterval(() => {
            setElapsedSeconds((prev) => {
                const next = prev + 1;
                if (next >= TOTAL_SECONDS) {
                    setIsRunning(false);
                    return TOTAL_SECONDS;
                }
                return next;
            });
        }, Math.round(1000 / speedMultiplier));

        return () => clearInterval(intervalRef.current);
    }, [isRunning, speedMultiplier]);

    useEffect(() => {
        if (elapsedSeconds >= TOTAL_SECONDS && isRunning === false) {
            socket.emit("set_trading_active", { tradingActive: false });
        }
    }, [elapsedSeconds, isRunning]);

    useEffect(() => {
        
        return () => {
            socket.emit("set_trading_active", { tradingActive: false });
        };
    }, []);

    // currentTime: elapsedSeconds 기준으로 5분 단위 슬롯계산 (early return 전에 선언)
    const currentTime = Math.min(60, Math.floor(elapsedSeconds / 300) * 5);

    // 시간대가 바뀔 때마다 서버로 가격 브로드캐스트
    useEffect(() => {
        if (!priceTable) return;
        socket.emit("update_prices", {
            prices: getPricesAtTime(priceTable, currentTime),
            currentTime,
        });
    }, [currentTime, priceTable]);

    if (!priceTable) {
        return <div className="board">주가 테이블 로딩 중...</div>;
    }

    const currentPrices = getPricesAtTime(priceTable, currentTime);
    const companies = Object.keys(priceTable).sort();
    const timeSlots = Object.keys(priceTable[companies[0]] || {})
        .map((time) => Number(time))
        .sort((a, b) => a - b);

    const changeTable = {};
    for (const time of timeSlots) {
        changeTable[time] = {};
        for (const company of companies) {
            changeTable[time][company] = 0;
        }
    }

    for (const variation of variations) {
        const { time, company, priceChange } = variation;
        if (changeTable[time] && Object.prototype.hasOwnProperty.call(changeTable[time], company)) {
            changeTable[time][company] = priceChange;
        }
    }

    function giveRandomInfo() {
        const allEntries = [];
        for (const time of timeSlots) {
            for (const company of companies) {
                if (changeTable[time][company] === 0) continue;
                allEntries.push({
                    time,
                    company,
                    priceChange: changeTable[time][company],
                });
            }
        }

        // 유저마다 각각 다른 랜덤 3개 생성
        const recipients = users.map((user) => {
            const shuffled = [...allEntries].sort(() => Math.random() - 0.5);
            return {
                id: user.id,
                infos: shuffled.slice(0, Math.min(3, shuffled.length)),
            };
        });

        if (recipients.length > 0) {
            socket.emit("share_price_info", { recipients });
        }
    };

    return (
        <div className="board">
            <h2>주식 시장</h2>

            <div className="board-toolbar">
                <button className="board-toggle-btn" onClick={() => setShowAssetsBoard((prev) => !prev)}>
                    {showAssetsBoard ? "자산 현황 숨기기" : "자산 현황 보기"}
                </button>
            </div>

            {showAssetsBoard && (
                <div className="board-assets-panel">
                    <h3>플레이어 자산 현황</h3>
                    <div className="board-assets-table-wrap">
                        <table className="board-assets-table">
                            <thead>
                                <tr>
                                    <th>플레이어</th>
                                    <th>현금</th>
                                    <th>A</th>
                                    <th>B</th>
                                    <th>C</th>
                                    <th>D</th>
                                    <th>E</th>
                                </tr>
                            </thead>
                            <tbody>
                                {users.map((user) => (
                                    <tr key={user.id}>
                                        <td>{user.username}</td>
                                        <td>{user.assets?.money?.toLocaleString() ?? "-"}원</td>
                                        <td>{user.assets?.stocks?.A ?? 0}주</td>
                                        <td>{user.assets?.stocks?.B ?? 0}주</td>
                                        <td>{user.assets?.stocks?.C ?? 0}주</td>
                                        <td>{user.assets?.stocks?.D ?? 0}주</td>
                                        <td>{user.assets?.stocks?.E ?? 0}주</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* 타이머 & 거래 시작 & 배율 */}
            <div className="board-header">
                <div className="timer-row">
                    <div className="timer-display">{formatTime(START_SECONDS + elapsedSeconds)}</div>
                    {!isRunning && elapsedSeconds === 0 && (
                        <button
                            className="start-btn"
                            onClick={() => {
                                socket.emit("set_trading_active", { tradingActive: true });
                                giveRandomInfo();
                                setIsRunning(true);
                            }}
                        >
                            거래 시작
                        </button>
                    )}
                    <div className="speed-control">
                        {SPEED_OPTIONS.map((speed) => (
                            <label key={speed} className={`speed-label${speedMultiplier === speed ? " active" : ""}`}>
                                <input
                                    type="radio"
                                    name="speed"
                                    value={speed}
                                    checked={speedMultiplier === speed}
                                    onChange={() => setSpeedMultiplier(speed)}
                                />
                                {speed}x
                            </label>
                        ))}
                    </div>
                </div>
                {/* <div className="board-info-row">
                    <button className="info-share-btn" onClick={giveRandomInfo}>
                        정보 주기
                    </button>
                </div> */}
                {/* <div className="time-progress-bar">
                    <div
                        className="time-progress-fill"
                        style={{ width: `${(elapsedSeconds / TOTAL_SECONDS) * 100}%` }}
                    />
                </div> */}
            </div>

            {/* 회사별 주가 표시 */}
            <div className="price-board">
                <div className="price-grid">
                    {companies.map((company) => (
                        <div key={company} className="price-card">
                            <div className="company-name">{company}</div>
                            <div className="price">{currentPrices[company].toLocaleString()}원</div>
                        </div>
                    ))}
                </div>
            </div>

            {/* 변동 내역 */}
            <div className="variations-info">
                <h3>총 변동 횟수: {variations.length}회</h3>
                <div className="variation-table-wrap">
                    <table className="variation-table">
                        <thead>
                            <tr>
                                <th>시간</th>
                                {companies.map((company) => (
                                    <th key={company}>{company}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {timeSlots.map((time) => (
                                <tr key={time}>
                                    <td>{time}분</td>
                                    {companies.map((company) => {
                                        const change = changeTable[time][company];
                                        const cls = change > 0 ? "up" : change < 0 ? "down" : "flat";

                                        return (
                                            <td key={`${time}-${company}`} className={`change-cell ${cls}`}>
                                                {change === 0
                                                    ? "0"
                                                    : `${change > 0 ? "+" : ""}${change.toLocaleString()}`}
                                            </td>
                                        );
                                    })}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

        </div>
    );
}
