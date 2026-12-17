// 実行: node --test _tests/selected-draw.test.cjs（外部パッケージ・通信不要）
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
    .map(match => match[1]).find(source => source.includes('function calculate('));

function calculateWith(value, valid = true) {
    const calls = [];
    const input = {
        value, valueAsNumber: Number(value), min: '6', max: '20',
        reportValidity: () => valid,
    };
    const stub = { value: '0', classList: { add() {}, remove() {} }, scrollIntoView() {} };
    const context = {
        lucide: { createIcons() {} },
        document: { getElementById: id => id === 'naturalDraws' ? input : stub },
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
    return { calls, result };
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
