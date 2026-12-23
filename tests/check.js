const assert=require("node:assert/strict"),boot=require("./runtime");
let count=0;
function test(label,fn){fn();console.log("OK",++count,label)}
const A="/bytepet2_a.json",B="/bytepet2_b.json",old="/bytepet_a.json";
const v1={v:1,species:2,hp:79,xp:420,seq:7,name:"PIXEL",t:4500,owned:7,room:2,coins:133,trip:2,left:80000};
function start(opts={}){const b=boot(opts);if(!b.a.s)b.a.action("sel");return b}
for(const mode of ["w","write","append"])test("migrate and rotate / "+mode,()=>{
  const files={[old]:JSON.stringify({...v1,seq:6})+JSON.stringify(v1)+'{"t":'};
  const orig=files[old],{a}=boot({files,mode});
  assert.equal(a.s.name,"PIXEL");assert.equal(a.s.left,80000);assert.equal(a.s.room,2);
  assert.equal(a.s.coins,133);assert.equal(a.s.v,2);assert.equal(a.s.seq,8);
  for(let i=0;i<20;i++){a.s.coins++;assert.ok(a.save())}
  assert.equal(files[old],orig);assert.equal(JSON.parse(files[A]).seq,28);assert.equal(JSON.parse(files[B]).seq,27);
  assert.equal(boot({files,mode}).a.s.coins,153);
  files[A]='{"bad":';assert.equal(boot({files,mode}).a.s.coins,152);
});
test("failed writes preserve the active slot and retry",()=>{
  const {a,files,fail}=start({mode:"append"});const first=files[A];a.s.coins++;
  fail(true);assert.equal(a.save(),false);assert.equal(files[A],first);assert.equal(a.slot,0);assert.equal(a.s.seq,1);
  a.choose("exit",1);assert.equal(a.view,"exit");fail(false);assert.ok(a.save());assert.equal(a.slot,1);
});
test("no catch-up on millis; valid time caps at six hours",()=>{
  const t=1800000000000;
  assert.equal(boot({ms:999999,files:{[old]:JSON.stringify(v1)}}).a.s.age,0);
  assert.equal(boot({ms:t,files:{[old]:JSON.stringify({...v1,t:t-86400000})}}).a.s.age,21600000);
});
test("care, cooldown, sleep and dock rescue",()=>{
  const {a}=start();a.choose("care",0);assert.equal(a.pose,"eat");a.choose("care",2);assert.equal(a.pose,"wash");
  a.choose("care",3);assert.equal(a.pose,"love");a.choose("care",3);assert.equal(a.s.cares,3);
  a.choose("care",4);assert.equal(a.pose,"sleep");a.tick(31000);a.choose("care",4);
  Object.assign(a.s,{energy:1,hp:10,food:0,coins:0});a.choose("care",6);assert.ok(a.s.hp>=35&&a.s.energy>=10);
  a.choose("profile",1);assert.equal(a.s.contracts,1);a.choose("profile",1);assert.equal(a.s.contracts,1);
});
test("three expeditions, restart, research, unlock, no duplicate payout",()=>{
  let {a,files}=start();Object.assign(a.s,{xp:500,trait:2});
  for(let i=0;i<3;i++) {
    a.choose("travel",i);assert.equal(a.s.left,[96000,384000,720000][i]);a=boot({files}).a;
    a.tick(a.s.left);a.choose("travel",3);assert.equal(a.view,"cargo");a.action("next");a.action("sel");
    assert.equal(a.s.relic.toString(2).split("1").length-1,[1,3,6][i]);assert.equal(a.s.trip,0);
    a.choose("travel",3);assert.equal(a.s.trips,i+1);
  }
  assert.equal(boot({files}).a.s.room,3);
});
test("salvage and level gate",()=>{
  const {a}=start();a.choose("travel",2);assert.equal(a.s.trip,0);
  a.choose("travel",0);a.tick(120000);a.choose("travel",3);a.action("sel");assert.equal(a.s.kits,2);
});
test("accessories, no double billing, fourth form",()=>{
  const {a,files}=start();Object.assign(a.s,{coins:200,xp:1900,bond:74});assert.equal(a.stage(),3);
  a.choose("care",3);assert.equal(a.stage(),4);
  for(let i=5;i<=7;i++){a.choose("shop",i);let c=a.s.coins;a.choose("shop",i);assert.equal(a.s.coins,c)}
  assert.equal(boot({files}).a.s.gear,3);a.choose("shop",8);assert.equal(a.s.gear,0);
});
test("all four games, win paths, records and lock miss",()=>{
  const {a,set,now}=start();
  function begin(i){a.choose("arcade",i);a.action("sel")}
  function step(t){set(t);a.gameTick(t)}
  begin(0);step(a.g.until);set(now()+190);a.action("sel");assert.equal(a.s.bestPulse,190);
  begin(1);for(let n=0;n<6;n++){
    for(let i=0;i<=n;i++){step(a.g.until);step(a.g.until)}
    for(let digit of a.g.seq.slice()){while(a.g.phase==="input"&&a.g.pick!==digit)a.action("next");a.action("sel")}
  }
  assert.equal(a.s.bestMemory,6);begin(2);
  for(let i=0;i<150&&a.g.phase==="run";i++){a.g.lane=a.g.target;step(now()+230)}
  assert.equal(a.s.bestCatch,12);
  begin(3);for(let i=0;i<8;i++){
    const g=a.g;step(g.start+Math.round((g.target-18)/284*(1900-130*i)/2));a.action("sel")
  }
  assert.equal(a.s.bestLock,8);assert.equal(a.s.wins,4);assert.equal(a.s.qWin,2);
  begin(3);for(let i=0;i<3;i++)a.action("sel");assert.equal(a.g.phase,"end");assert.equal(a.g.reward,0);
});
test("sprite fallback and menu paging",()=>{
  const {a}=start({sprite:"broken"});assert.equal(a.sprite,null);
  for(let [s,n] of Object.entries({care:8,shop:10,travel:5,arcade:5,settings:8,profile:4,exit:3})){
    a.go(s);for(let i=0;i<n;i++)a.action("next");a.action("esc");assert.equal(a.view,"home");
  }
});
test("full event loop from hatch to save and exit",()=>{
  const {files}=boot({loop:true,keys:["next","","sel","","sel","","sel","","esc","","next","","sel"]});
  const a=boot({files}).a;assert.equal(a.s.species,1);assert.equal(a.s.cares,1);
});
test("sprite boundaries across species, rooms, forms and poses",()=>{
  function bounds(x,y,w,h){if(!(x>=0&&y>=0&&w>0&&h>0&&x+w<=162&&y+h<=100))throw Error([x,y,w,h].join(","))}
  const {a}=start({sprite:true});const sp=a.sprite;sp.drawFillRect=bounds;sp.drawRect=bounds;
  sp.drawLine=(x,y,j,k)=>{bounds(x,y,1,1);bounds(j,k,1,1)};
  sp.setTextSize=n=>sp.n=n;sp.drawString=(s,x,y)=>bounds(x,y,6*sp.n*s.length,8*sp.n);
  for(let i=0;i<3;i++)for(let r=0;r<4;r++)for(let stage=0;stage<4;stage++){
    Object.assign(a.s,{species:i,room:r,xp:[0,400,1100,1900][stage],bond:90,gear:r});
    for(let p=0;p<48;p++)a.frame(p);
    for(let pose of ["eat","wash","repair","love","evolve","fly","sad","happy","sleep"]){
      a.s.trip=pose==="fly"?1:0;a.s.sleep=pose==="sleep"?1:0;
      for(let f=0;f<16;f++){a.poseFor(pose,120*f);assert.ok(a.sprite,[i,r,stage,pose,f].join("/"))}
    }
  }
});
