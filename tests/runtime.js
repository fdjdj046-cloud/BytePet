// Test boundary only. The shipped game needs no Node dependencies.
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");
const source = fs.readFileSync(path.join(__dirname, "../BytePet.js"), "utf8");
const hooks = `
  api = {
    get s(){return state}, get g(){return game}, get view(){return screen},
    get sprite(){return sprite}, get slot(){return slot},get saved(){return saved},
    get msg(){return notice}, get mode(){return saveMode}, get pose(){return mood()},
    action, tick, save, gameTick, stage, show, home, go, habitat, pet, backdrop,
    choose(s,i){go(s);index=i;action("sel")},
    page(s,i){screen=s;index=i;show()},
    poseFor(p,ms){say("",p);animEnd=time()+1920-ms;noticeEnd=0;home()},
    frame(p){surface=sprite;offsetX=8;offsetY=28;
      backdrop(state.room,p,"idle");pet(89,82,state.species,stage(),"idle",p);
      surface=d;offsetX=0;offsetY=0;}
  };
  return;
`;
function boot(opts={}) {
  let ms=opts.ms||10000, steps=0, failed=false;
  const files=opts.files||{}, mode=opts.mode||"w", keys=opts.keys||[];
  const storage={
    read(p){if(p.fs!=="sd")throw Error("bad volume");return files[p.path]||""},
    write(p,data,m){if(failed)throw Error("SD removed");
      files[p.path]=(mode===m?"":this.read(p))+data;return true},
    remove(p){if(failed)throw Error("read only");delete files[p.path]}
  };
  const display=opts.display||{
    fill(){},drawFillRect(){},drawRect(){},drawLine(){},setTextSize(){},setTextColor(){},drawString(){},
    width:()=>320,height:()=>170
  };
  if(opts.sprite)display.Sprite=function(){return {...display,pushToDisplay(){if(opts.sprite==="broken")throw Error("no RAM")}}};
  const keyboard={getEscPress:()=>keys[steps]==="esc",getSelPress:()=>keys[steps]==="sel",
    getPrevPress:()=>keys[steps]==="prev",getNextPress:()=>keys[steps]==="next"};
  const ctx=vm.createContext({
    require(name){let r={keyboard,storage,display}[name];if(!r)throw Error(name);return r},
    now:()=>ms,delay(n){ms+=n;if(++steps>2000)throw Error("loop timeout")}
  });
  vm.runInContext(opts.loop?source:source.replace("  while(running)",hooks+"  while(running)"),ctx,{timeout:3000});
  return {a:ctx.api,files,set(t){ms=t},advance(t){ms+=t},fail(b){failed=b},now:()=>ms};
}
module.exports=boot;
