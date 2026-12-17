// 実行: node --test _tests/selected-draw.test.cjs（外部パッケージ・通信不要）
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
    .map(match => match[1]).find(source => source.includes('function calculate('));

function calculateWith(value, valid = true, overrides = {}) {
    const calls = [];
    const input = {
        value, valueAsNumber: Number(value), min: '6', max: '20',
        checkValidity: () => valid, reportValidity: () => valid,
    };
    const makeField = (value, valid = true) => ({
        value: String(value), valueAsNumber: Number(value),
        checkValidity: () => valid, reportValidity: () => valid,
        focus() {}, classList: { add() {}, remove() {}, toggle() {} }, scrollIntoView() {},
    });
    const elements = new Map([['naturalDraws', input], ['tCount1', makeField(4)]]);
    for (const [id, value] of Object.entries(overrides)) {
        const n = Number(value);
        elements.set(id, makeField(value, String(value) !== '' && Number.isInteger(n) &&
            (id.startsWith('sLook') ? n >= 1 : n >= 0) && n <= 50));
    }
    const context = {
        window: {},
        document: {
            addEventListener() {},
            getElementById(id) {
                if (!elements.has(id)) elements.set(id, makeField(0));
                return elements.get(id);
            },
        },
        setTimeout: fn => fn(),
    };
    runInNewContext(script, context);
    // 同じ枚数を再抽選したら別の結果を返す。乱数の偶然の一致に依存しない。
    context.runSimulation = (_, drawCount, iterations) => {
        calls.push([drawCount, iterations]);
        return { drawCount, comboRate: String(calls.length), targetRates: [String(calls.length)] };
    };
    let result;
    context.updateUI = (main, rows) => { result = { main, rows }; };
    context.calculate();
    return { calls, result, error: elements.get('inputError')?.textContent, status: elements.get('deckStatus')?.textContent };
}

test('初手5枚＋3ターン目の通常ドロー後は先攻7枚、後攻8枚', () => {
    assert.match(html, /初手5枚/);
    assert.match(html, /先攻7枚.*後攻8枚/);
});

test('6〜20枚を各3万回だけ試行し、指定行と同じ結果をメイン表示に使う', () => {
    const expected = Array.from({ length: 15 }, (_, i) => [i + 6, 30000]);
    for (const [count] of expected) {
        const { calls, result } = calculateWith(String(count));
        assert.deepEqual(result.main, result.rows[count - 6]);
        assert.deepEqual(calls, expected);
    }
});

test('入力欄が無効なら既定の8枚に差し替えず計算を中止する', () => {
    const field = html.match(/<input[^>]*id="naturalDraws"[^>]*>/)[0];
    for (const attribute of ['required', 'min="6"', 'max="20"', 'step="1"']) {
        assert.ok(field.includes(attribute), attribute);
    }
    for (const value of ['', '5', '20.5', '21']) {
        const { calls, result } = calculateWith(value, false);
        assert.deepEqual(calls, []);
        assert.equal(result, undefined);
    }
});

test('不正な採用数や50枚を超える構成は試行しない', () => {
    for (const counts of [{ tCount1: 26, sCount1: 25 }, { tCount1: '3.5' }, { sCount2: -1 }, { tCount2: '' }, { sCount3: 51 }]) {
        const run = calculateWith('8', true, counts);
        assert.deepEqual(run.calls, []);
        assert.match(run.error, /50/);
    }
    const full = calculateWith('8', true, { tCount1: 46, sCount1: 4, sLook1: 5 });
    assert.equal(full.calls.length, 15);
    assert.match(full.status, /50 \/ 50枚/);
});

test('対象が空のときと、有効なサーチのめくる枚数が範囲外のときは試行しない', () => {
    const noTargets = calculateWith('8', true, { tCount1: 0 });
    assert.deepEqual(noTargets.calls, []);
    assert.match(noTargets.error, /欲しいカード/);
    for (const look of ['', -1, 0, '2.5', 51]) {
        const bad = calculateWith('8', true, { sCount1: 4, sLook1: look });
        assert.deepEqual(bad.calls, []);
        assert.match(bad.error, /めくる枚数/);
    }
    const unused = calculateWith('8', true, { sCount1: 0, sLook1: '' });
    assert.equal(unused.calls.length, 15);
});
