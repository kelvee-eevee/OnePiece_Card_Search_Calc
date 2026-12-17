// npm不要: node --test _tests/selected-draw.test.cjs
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {test}=require('node:test');
const {runInNewContext}=require('node:vm');
const html=readFileSync(join(__dirname,'..','index.html'),'utf8');
const script=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(x=>x[1].includes('function calculate('))[1];

function calculateWith(overrides={}) {
    const posted=[], elements=new Map(), inputValues={tCount1:4,naturalDraws:8,searchSeed:17,...overrides};
    const field=id=>{
        const raw=String(inputValues[id]??0), n=Number(raw);
        let valid=raw!=='' && Number.isInteger(n)&&n>=0&&n<=50;
        if(id==='naturalDraws') valid=valid&&n>=6&&n<=20;
        if(id==='searchSeed') valid=raw===''||(Number.isInteger(n)&&n>=0&&n<=4294967295);
        if(id.startsWith('sLook')) valid=valid&&n>=1;
        return {value:raw,valueAsNumber:n,checkValidity:()=>valid,reportValidity:()=>valid,click(){},focus(){},
            classList:{add(){},remove(){},toggle(){}},addEventListener(){},scrollIntoView(){}};
    };
    const get=id=>{if(!elements.has(id))elements.set(id,field(id));return elements.get(id);};
    class WorkerMock {
        constructor(url){assert.match(url.href,/\/search\/worker\.mjs$/);this.handlers={};}
        addEventListener(name,fn){this.handlers[name]=fn;}
        terminate(){}
        postMessage(payload){
            posted.push(payload);
            const rows=Array.from({length:15},(_,i)=>({drawCount:i+6,comboRate:String(i+6)}));
            this.handlers.message({data:{type:'result',result:{main:rows[payload.params.currentDraws-6],rows,seed:payload.seed}}});
        }
    }
    let rendered;
    const context={window:{},URL,Worker:WorkerMock,document:{getElementById:get,addEventListener(){},baseURI:'https://test.invalid/'}};
    runInNewContext(script,context);
    context.updateUI=(main,rows)=>{rendered={main,rows};};
    context.calculate();
    return { posted, rendered, error:get('inputError').textContent??'', status:get('deckStatus').textContent };
}

test('先攻7枚・後攻8枚の例を維持。指定行をメイン表示に使う',()=>{
    assert.match(html,/初手5枚/);
    assert.match(html,/先攻7枚.*後攻8枚/);
    for(let d=6;d<=20;d++){
        const run=calculateWith({naturalDraws:d});
        assert.equal(run.posted.length,1);
        assert.equal(run.posted[0].params.currentDraws,d);
        assert.equal(run.rendered.main,run.rendered.rows[d-6]);
    }
});

test('採用枚数・対象・ドロー枚数・シード・参照枚数の異常はWorkerに渡さない',()=>{
    for(const input of [
        {tCount1:26,sCount1:25},{tCount1:'2.5'},{sCount1:-1},{tCount1:51},{tCount1:0},{tCount2:''},
        {naturalDraws:5},{naturalDraws:20.5},{naturalDraws:''},{naturalDraws:21},
        {searchSeed:4294967296},{sCount1:4,sLook1:0},{sCount1:4,sLook1:''},
    ]) assert.equal(calculateWith(input).posted.length,0,JSON.stringify(input));
    const full=calculateWith({tCount1:46,sCount1:4,sLook1:5});
    assert.equal(full.posted.length,1);
    assert.match(full.status,/50 \/ 50枚/);
});
