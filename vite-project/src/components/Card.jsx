import { useState } from "react";
import "../css/Card.css";
import v from "../assets/vite.svg";

export default function Card({ hint }) {
    if (!hint) {
        return null;
    }

    const change = Number(hint.priceChange ?? hint.price ?? 0);
    const changeClass = change > 0 ? "up" : change < 0 ? "down" : "flat";
    const changeText = change === 0 ? "0" : `${change > 0 ? "+" : ""}${change.toLocaleString()}`;

    const [flipped, setFlipped] = useState(true);

    const handleClick = () => {
        setFlipped((prev) => !prev);
    };

    return (
        <div onClick={handleClick} className={`card-container ${flipped ? "flipped" : ""}`}>
            <div className="card-inner">
                <div className="card-face card-front">
                    <img className="card-front-image" src={v} alt={`${hint.company} 카드`} />
                    <div className="card-front-overlay">
                        {/* <span className="card-front-label">공개 정보</span> */}
                        <div className="card-front-main">
                            <span className={`card-front-change ${changeClass}`}>{changeText}</span>
                            <br />
                            <span className="card-front-company">{hint.company}</span>
                            <span className="card-front-time">{hint.time}분</span>
                        </div>
                    </div>
                </div>

                <article className="card-face card-back card-back-mask">
                    <span className="card-back-title">SEALED</span>
                    <p className="card-back-desc">클릭하면 정보 확인</p>
                </article>
            </div>
        </div>
    );
}
