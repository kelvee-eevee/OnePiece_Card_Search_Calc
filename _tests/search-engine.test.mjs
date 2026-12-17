import test from 'node:test';
import assert from 'node:assert/strict';
import {simulateSearchTable} from '../search/engine.mjs';

const params={deckSize:50,currentDraws:8,targets:[{id:'A',count:4},{id:'B',count:4}],
    searchers:[{id:'S',count:4,look:5,targets:['A','B']}]};

test('15行は各3万回。一致したシードで再現し、指定行は2回計算しない',()=>{
    let progresses=[];
    const result=simulateSearchTable(params,19,(done,total)=>progresses.push([done,total]));
    assert.deepEqual(result,simulateSearchTable(params,19));
    assert.notDeepEqual(result.rows,simulateSearchTable(params,20).rows);
    assert.equal(result.iterations,30000);
    assert.equal(result.main,result.rows[2]);
    assert.deepEqual(progresses,Array.from({length:15},(_,i)=>[i+1,15]));
});

test('確実なサーチを構成した場合と、サーチなしの単純な引き込み',()=>{
    const one={deckSize:50,currentDraws:8,targets:[{id:'A',count:1}],searchers:[]};
    const first=simulateSearchTable(one,42);
    for(const row of first.rows) assert.ok(Math.abs(Number(row.comboRate)-100*row.drawCount/50)<1);
    const sure={...one,searchers:[{id:'S',count:49,look:50,targets:['A']}]};
    assert.equal(simulateSearchTable(sure,42).main.comboRate,'100.0');
});

test('最大50枚、0〜4,294,967,295のシード、有効なサーチ条件を強制',()=>{
    assert.throws(()=>simulateSearchTable({...params,targets:[{id:'A',count:51}]},0),/50枚/);
    assert.throws(()=>simulateSearchTable({...params,currentDraws:21},0),/ドロー枚数/);
    assert.throws(()=>simulateSearchTable(params,-1),/シード/);
    assert.throws(()=>simulateSearchTable({...params,searchers:[{id:'S',count:4,look:0,targets:['A']}]},0),/サーチの条件/);
});
