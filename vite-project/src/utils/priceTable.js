function normalizePriceConfig(priceConfig = {}) {
    const unitCandidates = [1, 10, 1000];
    const rawMin = Number(priceConfig.minPriceChange ?? 1000);
    const rawMax = Number(priceConfig.maxPriceChange ?? 10000);
    const unit = unitCandidates.includes(Number(priceConfig.priceUnit))
        ? Number(priceConfig.priceUnit)
        : 1000;

    const minNormalized = Math.max(unit, Math.floor(rawMin / unit) * unit);
    const maxNormalized = Math.max(minNormalized, Math.floor(rawMax / unit) * unit);

    return {
        minPriceChange: minNormalized,
        maxPriceChange: maxNormalized,
        priceUnit: unit,
    };
}

/**
 * 주가 변동 테이블 생성
 * @param {number} variationCount - 변동 횟수 (prop)
 * @param {object} priceConfig - 가격 설정값
 * @returns {object} { variations: [], priceTable: {}, config: {} }
 *   - variations: 변동 내역 배열
 *   - priceTable: 회사별 시간대별 주가 (예: { A: { 0: 20000, 5: 22500 }, ... })
 *   - config: 실제 적용된 최소/최대/단위
 */
export function generatePriceTable(variationCount, priceConfig = {}) {
    const COMPANIES = ["A", "B", "C", "D", "E"];
    const TIME_SLOTS = Array.from({ length: 13 }, (_, i) => (i) * 5); // [0, 5, 10, ..., 55]
    const INITIAL_PRICE = priceConfig.initialStockPrice || 20000;
    const { minPriceChange, maxPriceChange, priceUnit } = normalizePriceConfig(priceConfig);
    

    // 1. 무작위 조합 생성 (중복 없음)
    const variations = [];
    const usedCombinations = new Set();

    let attempts = 0;
    const maxAttempts = variationCount * 100; // 무한 루프 방지

    while (variations.length < variationCount && attempts < maxAttempts) {
        attempts++;

        const randomTime = TIME_SLOTS[Math.floor(Math.random() * TIME_SLOTS.length)];
        const randomCompany = COMPANIES[Math.floor(Math.random() * COMPANIES.length)];
        const combinationKey = `${randomTime}-${randomCompany}`;

        // 이미 사용된 조합인지 확인
        if (usedCombinations.has(combinationKey)) {
            continue;
        }

        if(randomTime === 0){
            continue; // 초기 시간대는 변동이 없도록 (모든 회사가 20000원으로 시작)
        }

        const isIncrease = Math.random() > 0.5;
        const possibleSteps = Math.floor((maxPriceChange - minPriceChange) / priceUnit);
        const randomStep = Math.floor(Math.random() * (possibleSteps + 1));
        let priceChange = minPriceChange + randomStep * priceUnit;
        priceChange = isIncrease ? priceChange : -priceChange;

        // 같은 회사의 현재 시간까지 확정된 변동을 합산해 예상 주가를 계산한다.
        const accumulatedChange = variations
            .filter((v) => v.company === randomCompany && v.time <= randomTime)
            .reduce((sum, v) => sum + v.priceChange, 0);
        const projectedPrice = INITIAL_PRICE + accumulatedChange + priceChange;

        // 합산 결과가 음수라면 음수 변동을 양수 변동으로 전환한다.
        if (projectedPrice < 0 && priceChange < 0) {
            priceChange = Math.abs(priceChange);
        }

        variations.push({
            time: randomTime,
            company: randomCompany,
            priceChange,
        });

        usedCombinations.add(combinationKey);
    }

    // 2. 주가 테이블 계산
    const priceTable = {};

    // 초기화: 모든 회사의 모든 시간대 주가를 초기값으로 설정
    for (const company of COMPANIES) {
        priceTable[company] = {};
        for (const time of TIME_SLOTS) {
            priceTable[company][time] = INITIAL_PRICE;
        }
    }

    // 3. 변동 적용 (시간순 정렬 후 누적)
    variations.sort((a, b) => a.time - b.time);

    for (const variation of variations) {
        const { time, company, priceChange } = variation;

        // 현재 시간대의 주가
        let currentPrice = priceTable[company][time];

        // 변동 적용
        let newPrice = currentPrice+ priceChange;

        priceTable[company][time] = newPrice;

        // 이후 시간대에 반영
        const timeIndex = TIME_SLOTS.indexOf(time);
        for (let i = timeIndex + 1; i < TIME_SLOTS.length; i++) {
            priceTable[company][TIME_SLOTS[i]] = newPrice;
        }
    }

    return {
        variations,
        priceTable,
        config: {
            minPriceChange,
            maxPriceChange,
            priceUnit,
        },
    };
}

/**
 * 특정 시간대의 모든 회사 주가 조회
 * @param {object} priceTable
 * @param {number} time - 분 단위 (0, 5, 10, ..., 55)
 * @returns {object} { A: 20000, B: 20000, ... }
 */
export function getPricesAtTime(priceTable, time) {
    const result = {};
    for (const company of Object.keys(priceTable)) {
        result[company] = priceTable[company][time];
    }
    return result;
}

/**
 * 특정 회사의 시간대별 주가 변화 조회
 * @param {object} priceTable
 * @param {string} company - 회사명 (A, B, C, D, E)
 * @returns {object} { 0: 20000, 5: 22500, ... }
 */
export function getPricesByCompany(priceTable, company) {
    return priceTable[company] || {};
}
