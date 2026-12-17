// The current UI models a fixed 50-card deck, up to five targets and five searchers.
export const DECK_SIZE = 50;
export const ITERATIONS = 30000;
export const DRAW_RANGE = Object.freeze([6, 20]);

export function createRandom(seed) {
    let s = seed >>> 0;
    return () => {
        s = (s + 0x6d2b79f5) >>> 0;
        let x = Math.imul(s ^ (s >>> 15), s | 1);
        x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
        return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
}

function prepare(params) {
    const { targets, searchers, deckSize } = params;
    if (deckSize !== DECK_SIZE || !Array.isArray(targets) || targets.length < 1 || targets.length > 5 ||
        !Array.isArray(searchers) || searchers.length > 5) throw new Error('デッキ入力を確認してください。');
    const allCards = [...targets, ...searchers];
    if (new Set(allCards.map(c => c.id)).size !== allCards.length ||
        allCards.some(c => !Number.isInteger(c.count) || c.count < 1 || c.count > 50) ||
        allCards.reduce((sum, c) => sum + c.count, 0) > DECK_SIZE) throw new Error('デッキ50枚に収まるよう入力してください。');
    const targetIndex = new Map(targets.map((c,i) => [c.id,i]));
    const firstSearcher = targets.length + 1;
    const rules = searchers.map(s => {
        if (!Number.isInteger(s.look) || s.look < 1 || s.look > 50 || !Array.isArray(s.targets) ||
            s.targets.some(id => !targetIndex.has(id))) throw new Error('サーチの条件を確認してください。');
        return { mask: s.targets.reduce((mask,id) => mask | (1 << targetIndex.get(id)),0), look:s.look };
    });
    const deckTemplate = new Uint8Array(DECK_SIZE);
    let pos = 0;
    allCards.forEach((card,i) => {
        deckTemplate.fill(i+1,pos,pos+card.count);
        pos += card.count;
    });
    return { deckTemplate, rules, firstSearcher, goalMask:(1<<targets.length)-1, targets: targets.length };
}

function sample(compiled, drawCount, iterations, random) {
    const { deckTemplate, rules, firstSearcher, targets, goalMask } = compiled;
    const deck = new Uint8Array(DECK_SIZE), targetCounts = new Uint32Array(targets);
    let combo = 0;
    for (let i = 0; i < iterations; i++) {
        deck.set(deckTemplate);
        for (let j=DECK_SIZE-1; j>0; j--) {
            const k = Math.floor(random()*(j+1));
            const swap = deck[j]; deck[j] = deck[k]; deck[k] = swap;
        }
        let found = 0;
        for (let k=0; k<drawCount; k++) {
            const card = deck[k];
            if (card > 0 && card < firstSearcher) found |= 1 << (card-1);
        }
        let next = drawCount;
        for (let k=0; k<drawCount && found!==goalMask; k++) {
            const card = deck[k];
            if (card < firstSearcher) continue;
            const rule = rules[card-firstSearcher];
            const end = Math.min(DECK_SIZE,next+rule.look);
            const missing = rule.mask & ~found;
            for (let j=next; j<end; j++) {
                const candidate = deck[j];
                if (candidate > 0 && candidate < firstSearcher) {
                    const bit = 1 << (candidate-1);
                    if ((missing & bit)!==0) { found |= bit; break; }
                }
            }
            next = end;
        }
        if (found===goalMask) combo++;
        for (let k=0;k<targets;k++) if (found & (1<<k)) targetCounts[k]++;
    }
    return { drawCount, comboRate:(combo/iterations*100).toFixed(1),
        targetRates:Array.from(targetCounts,v=>(v/iterations*100).toFixed(1)) };
}

export function simulateSearchTable(params, seed, onProgress, iterations=ITERATIONS) {
    const [min,max] = DRAW_RANGE;
    if (!Number.isInteger(params.currentDraws) || params.currentDraws < min || params.currentDraws > max ||
        !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff ||
        !Number.isInteger(iterations) || iterations < 1 || iterations > ITERATIONS) throw new Error('ドロー枚数・シード・試行回数を確認してください。');
    const compiled = prepare(params);
    const rows = [];
    for (let d=min;d<=max;d++) {
        rows.push(sample(compiled,d,iterations,createRandom(seed ^ Math.imul(d,0x9e3779b9))));
        onProgress?.(rows.length,max-min+1);
    }
    return { main:rows[params.currentDraws-min], rows, seed, iterations };
}
