// components/Exchange.jsx
import { useEffect, useRef, useState } from "react";
import { useGameStore } from "../store/useGameStore";
import * as playerSocket from "../hooks/usePlayerSocket";
import "../css/Exchange.css";

const EXCHANGE_TIME_LIMIT = 30;
const COMPANIES = ["A", "B", "C", "D", "E"];

export default function Exchange({ assets, stockSupply, onLeave, onAssetsUpdate, onStockSupplyUpdate }) {
    const currentPrices = useGameStore((s) => s.currentPrices);
    const [timeLeft, setTimeLeft] = useState(EXCHANGE_TIME_LIMIT);
    const [quantities, setQuantities] = useState({ A: 1, B: 1, C: 1, D: 1, E: 1 });
    const timerRef = useRef(null);

    const runBuy = (company, qty) => {
        playerSocket.buy_stock(company, qty, (res) => {
            if (res.ok) {
                onAssetsUpdate(res.assets);
                onStockSupplyUpdate(res.stockSupply);
            } else {
                alert(`매수 실패: ${res.reason}`);
            }
        });
    };

    const runSell = (company, qty) => {
        playerSocket.sell_stock(company, qty, (res) => {
            if (res.ok) {
                onAssetsUpdate(res.assets);
                onStockSupplyUpdate(res.stockSupply);
            } else {
                alert(`매도 실패: ${res.reason}`);
            }
        });
    };

    useEffect(() => {
        timerRef.current = setInterval(() => {
            setTimeLeft((prev) => {
                if (prev <= 1) {
                    clearInterval(timerRef.current);
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);

        return () => {
            clearInterval(timerRef.current);
        };
    }, []);

    const handleBuy = (company) => {
        const qty = quantities[company];
        runBuy(company, qty);
    };

    const handleSell = (company) => {
        const qty = quantities[company];
        runSell(company, qty);
    };

    const handleBuyAll = (company) => {
        const price = currentPrices?.[company] || 0;
        const availableSupply = stockSupply?.[company] || 0;
        const availableMoney = assets?.money || 0;

        if (price <= 0) {
            alert("매수 실패: price_not_available");
            return;
        }

        const affordableQty = Math.floor(availableMoney / price);
        const qty = Math.min(availableSupply, affordableQty);

        if (qty <= 0) {
            alert("매수 가능한 수량이 없습니다.");
            return;
        }

        runBuy(company, qty);
    };

    const handleSellAll = (company) => {
        const qty = assets?.stocks?.[company] || 0;

        if (qty <= 0) {
            alert("매도 가능한 주식이 없습니다.");
            return;
        }

        runSell(company, qty);
    };

    const handleLeave = () => {
        // 타이머 정리 후 onLeave 호출 (cleanup에서의 leave_exchange 중복 방지를 서버가 처리)
        clearInterval(timerRef.current);
        playerSocket.leave_exchange();
        onLeave();
    };

    return (
        <div className="exchange">
            <div className="exchange-header">
                <h3>거래소</h3>
                <div className={`exchange-timer ${timeLeft <= 10 ? "urgent" : ""}`}>
                    남은 시간: <strong>{timeLeft}</strong>초
                </div>
                <button className="exchange-leave-btn" onClick={handleLeave}>
                    퇴장
                </button>
            </div>

            <div className="exchange-assets-bar">
                <span className="assets-money">
                    💰 {assets?.money?.toLocaleString() ?? "-"}원
                </span>
                {COMPANIES.map((c) => (
                    <span key={c} className="assets-stock-chip">
                        {c}: 보유 {assets?.stocks?.[c] ?? 0}주 / 재고 {stockSupply?.[c] ?? "-"}주
                    </span>
                ))}
            </div>

            <table className="exchange-trade-table">
                <thead>
                    <tr>
                        <th className="company-col">회사</th>
                        <th className="price-col">현재가</th>
                        <th>사기</th>
                        <th>팔기</th>
                        <th className="holding-col">보유</th>
                    </tr>
                </thead>
                <tbody>
                    {COMPANIES.map((company) => (
                        <tr key={company}>
                            {(() => {
                                const currentPrice = Number(currentPrices?.[company] || 0);
                                const myMoney = Number(assets?.money || 0);
                                const myHolding = Number(assets?.stocks?.[company] || 0);
                                const canBuyOne = currentPrice > 0 && myMoney >= currentPrice;
                                const canSellOne = myHolding > 0;

                                return (
                                    <>
                            <td className="company-col">{company}</td>
                            <td className="price-col">
                                {currentPrices?.[company]?.toLocaleString() ?? "-"}원
                            </td>
                            <td>
                                <button className="buy-btn" onClick={() => handleBuy(company)} disabled={!canBuyOne}>
                                    1
                                </button>
                                <br />
                                <button className="buy-all-btn" onClick={() => handleBuyAll(company)} disabled={!canBuyOne}>
                                    all
                                </button>
                            </td>
                            <td>
                                <button className="sell-btn" onClick={() => handleSell(company)} disabled={!canSellOne}>
                                    1
                                </button>
                                <br />
                                <button className="sell-all-btn" onClick={() => handleSellAll(company)} disabled={!canSellOne}>
                                    all
                                </button>
                            </td>
                            <td className="holding-col">
                                {assets?.stocks?.[company] ?? 0} / {stockSupply?.[company] ?? "-"}주
                            </td>
                                    </>
                                );
                            })()}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
