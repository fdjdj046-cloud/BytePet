// BytePet 2.0.0 / Orbit - original cyber-pet for Bruce JSInterpreter / T-Embed CC1101.
// ES5 only. No external assets, no radio, no WiFi. Display: 320x170 landscape.
(function () {
  var d = require("display"), k = require("keyboard"), fs = require("storage");
  var audio = null;
  try { audio = require("audio"); } catch (audioErr) {}
  var W = d.width(), H = d.height(), sx = W / 320, sy = H / 170;
  var C = {
    bg:0x0862, panel:0x1125, border:0x29CA, ink:0xEF7D, dim:0x8493,
    mint:0x57F1, aqua:0x3DFF, gold:0xFE66, pink:0xFBD0, red:0xF9C7,
    deep:0x0822, white:0xFFFF, violet:0xB49F, floor:0x19E8
  };
  var species = ["NOVA","MOSS","EMBER"];
  var perks = ["Arcade bonus +20%","Care XP +25%","Expedition loot +20%"];
  var colors = [C.aqua,C.mint,C.gold], shadows = [0x2492,0x24EB,0xBAA4];
  var names = ["PIP","BOLT","PIXEL","GHOST","LUNA","ZERO","NANO","BYTE","ECHO"];
  var rooms = ["Orbital lab","Moon garden","Neon city","Aurora bay"];
  var traits=["Playful","Gentle","Curious"];
  var boosts=["+3 arcade credits","+2 bond per care","20% faster travel"];
  var relics=["Sun key","Ice lens","Ion seed","Star map","Void gem","Halo ring"];
  var gear=["None","Crown","Scarf","Satellite"];
  var missions=["Care actions","Arcade wins","Trips claimed"];
  var targets=[3,2,1], bonuses=[14,20,28];
  var imported=false, lastStage=0;
  var OLD = [{fs:"sd",path:"/bytepet_a.json"},{fs:"sd",path:"/bytepet_b.json"}];
  var PATHS = [{fs:"sd",path:"/bytepet2_a.json"},{fs:"sd",path:"/bytepet2_b.json"}];
  var state, slot = -1, saved = true, dirty = false, lastCommit = 0;
  var screen = "home", index = 0, homeIndex = 0, running = true;
  var notice = "", noticeEnd = 0, anim = "idle", animEnd = 0, lastPose = "", evolved = false;
  var hatchSpecies = 0, nextDraw = 0, lastTick = 0, game = null;
  var lastKey = "", lastKeyTime = 0, lastSecond = -1;
  var sprite = null, surface = d, offsetX = 0, offsetY = 0;
  var actions = ["CARE","ARCADE","TRAVEL","SHOP","PROFILE","SYSTEM"];
  var care = ["Feed ration","Give treat","Wash pet","Pet / bond","Sleep / wake","Repair kit","Emergency dock (free)","Back"];
  var arcade = ["Pulse reaction","Memory circuit","Drone catch","Orbit lock","Back"];
  var travel = ["Scout / 2m / 12 power","Ruins / 8m / 25 power","Comet / 15m / 40 power / LV 5","Claim cargo","Back"];
  var shop = ["Ration x3 (9)","Treat x1 (7)","Repair kit (15)","Moon room (45)","Neon room (75)","Crown (30)","Scarf (25)","Satellite (60)","Unequip accessory","Back"];
  var settings = ["Sound","Offline time","Animation","Name","Room","Save now","Exit game","Back"];
  var achievements = ["First care","Level 5","100 credits","Explorer","Arcade ace","Collector"];
  function time() { return now(); }
  function rand(n) { return Math.floor(Math.random()*n); }
  function clamp(n,a,b) { return Math.max(a,Math.min(b,n)); }
  function validNum(n) { return typeof n === "number" && n >= -9007199254740991 && n <= 9007199254740991; }
  function clockOK(t) { return t >= 1577836800000 && t < 4102444800000; }
  function fresh(sp) {
    return {v:2, seq:0, species:sp, name:species[sp], hp:100, food:85, joy:80,
      energy:90, clean:90, bond:0, xp:0, coins:30, rations:5, treats:1, kits:1,
      age:0, sleep:0, sound:1, offline:1, motion:1, room:0, owned:1,
      cares:0, trips:0, wins:0, bestPulse:0, bestMemory:0, bestCatch:0,
      badges:0, trip:0, left:0, t:time(), petWait:0,
      trait:rand(3), relic:0, gear:0, closet:1, bestLock:0,
      qCare:0, qWin:0, qTrip:0, contracts:0};
  }
  function cleanSave(raw) {
    if (!raw || (raw.v !== 1 && raw.v !== 2) || !validNum(raw.seq) || !validNum(raw.species) ||
        raw.species < 0 || raw.species > 2 || raw.species % 1 !== 0 ||
        !validNum(raw.hp) || !validNum(raw.xp) || !validNum(raw.t)) return null;
    var o = fresh(raw.species), p;
    for (p in o) {
      if (typeof o[p] === "number" && validNum(raw[p])) o[p] = clamp(raw[p],0,9007199254740991);
    }
    if (typeof raw.name === "string" && /^[A-Z0-9 _-]{1,10}$/.test(raw.name)) o.name = raw.name;
    var meters = ["hp","food","joy","energy","clean","bond"], i;
    for (i=0;i<meters.length;i++) o[meters[i]]=clamp(o[meters[i]],0,100);
    var integers = ["seq","coins","rations","treats","kits","owned","badges","cares","trips","wins","bestPulse","bestMemory","bestCatch"];
    for (i=0;i<integers.length;i++) o[integers[i]]=Math.floor(o[integers[i]]);
    o.coins=clamp(o.coins,0,999999); o.rations=clamp(o.rations,0,99);
    o.treats=clamp(o.treats,0,99); o.kits=clamp(o.kits,0,99);
    o.v=2; o.xp=clamp(Math.floor(o.xp),0,9900);
    o.trait=clamp(Math.floor(o.trait),0,2);
    o.relic=o.relic&63; o.closet=(o.closet&15)|1; o.gear=o.gear&3;
    if(!(o.closet&(1<<o.gear))) o.gear=0;
    o.bestLock=clamp(Math.floor(o.bestLock),0,8);
    o.qCare=clamp(Math.floor(o.qCare),0,3);
    o.qWin=clamp(Math.floor(o.qWin),0,2);
    o.qTrip=clamp(Math.floor(o.qTrip),0,1);
    o.owned=(o.owned & 7)|1|(o.relic===63?8:0); o.badges=o.badges & 63;
    o.room=clamp(Math.floor(o.room),0,3);
    if (!(o.owned & (1<<o.room))) o.room=0;
    o.trip=clamp(Math.floor(o.trip),0,3); o.left=clamp(o.left,0,900000);
    if (!o.trip) o.left=0;
    o.sleep=o.sleep?1:0; o.sound=o.sound?1:0; o.offline=o.offline?1:0; o.motion=o.motion?1:0;
    o.petWait=clamp(o.petWait,0,30000);
    return o;
  }
  function readSlot(i,legacy) {
    var raw;
    try {raw=fs.read(legacy?OLD[i]:PATHS[i],false);} catch (readErr) {return null;}
    if(typeof raw!=="string"||!raw.length)return null;
    try {
      var direct=cleanSave(JSON.parse(raw));
      if(direct)return direct;
    } catch (parseErr) {}
    // Recover the last complete flat JSON object from an appended save.
    var end=raw.lastIndexOf("}"), start, recovered;
    while(end>=0) {
      start=raw.lastIndexOf("{",end);
      if(start<0)break;
      try {
        recovered=cleanSave(JSON.parse(raw.substring(start,end+1)));
        if(recovered)return recovered;
      } catch (recoverErr) {}
      if(start===0)break;
      end=raw.lastIndexOf("}",start-1);
    }
    return null;
  }
  function load() {
    var a=readSlot(0), b=readSlot(1);
    if(a&&(!b||a.seq>=b.seq)){slot=0;return a;}
    if(b){slot=1;return b;}
    a=readSlot(0,true); b=readSlot(1,true);
    if(a||b) {
      imported=true; dirty=true;
      return a&&(!b||a.seq>=b.seq)?a:b;
    }
    return null;
  }
  // Prefer overwrite, verify exact contents, keep the active slot intact.
  var saveMode="";
  function writeVerified(path,data,mode) {
    try {
      fs.write(path,data,mode);
      return fs.read(path,false)===data;
    } catch (verifyErr) {return false;}
  }
  function save() {
    if(!state)return false;
    var n=slot===0?1:0, old=state.seq, oldTime=state.t;
    state.seq=old+1; state.t=time();
    var path=PATHS[n];
    try {
      var data=JSON.stringify(state), ok=false;
      if(saveMode!=="remove") {
        var mode=saveMode||"w";
        ok=writeVerified(path,data,mode);
        if(ok)saveMode=mode;
        else {
          mode=mode==="w"?"write":"w";
          ok=writeVerified(path,data,mode);
          if(ok)saveMode=mode;
        }
      }
      if(!ok && ((slot>=0 && readSlot(slot)) || (slot<0 && imported && (readSlot(0,true)||readSlot(1,true))))) {
        // Only remove the inactive slot if the active backup is readable.
        try {fs.remove(path);} catch (removeErr) {}
        fs.write(path,data);
        ok=fs.read(path,false)===data;
        if(ok)saveMode="remove";
      }
      if(!ok)throw "Save verification failed";
      slot=n; saved=true; dirty=false; lastCommit=time(); return true;
    } catch (saveErr) {
      state.seq=old; state.t=oldTime; saved=false; dirty=true;
      lastCommit=time(); return false;
    }
  }
  function level() { return Math.min(99,1+Math.floor(state.xp/100)); }
  function stage() { return level()>=20 && state.bond>=75?4:level()>=12?3:level()>=5?2:1; }
  function stageName() { return ["","Hatchling","Evolved","Ascended","Stellar"][stage()]; }
  function addXP(n) {
    var old=stage(); state.xp=clamp(state.xp+n,0,9900);
    if(stage()>old) { evolved=true; say("EVOLUTION UNLOCKED!", "happy"); }
  }
  function credit(n) { state.coins=clamp(state.coins+n,0,999999); }
  function meters() {
    state.food=clamp(state.food,0,100); state.joy=clamp(state.joy,0,100);
    state.clean=clamp(state.clean,0,100); state.energy=clamp(state.energy,0,100);
    state.hp=clamp(state.hp,10,100); state.bond=clamp(state.bond,0,100);
  }
  function tick(ms) {
    if (!state || ms<=0) return;
    var m=ms/60000;
    state.age+=ms; state.petWait=Math.max(0,state.petWait-ms);
    state.food-=m*(state.sleep?0.25:0.65);
    state.joy-=m*(state.sleep?0.08:0.45);
    state.clean-=m*0.32;
    state.energy+=m*(state.sleep?4:-0.55);
    if(state.food<15 || state.clean<15 || state.energy<10) state.hp-=m*0.6;
    else if(state.food>55 && state.clean>55 && state.energy>45) state.hp+=m*0.15;
    if(state.trip) state.left=Math.max(0,state.left-ms);
    meters(); dirty=true;
  }
  function badges() {
    var yes=[state.cares>=1,level()>=5,state.coins>=100,state.trips>=3,state.wins>=5,(state.owned&7)===7], i;
    for(i=0;i<yes.length;i++) if(yes[i] && !(state.badges&(1<<i))) {
      state.badges|=1<<i; credit(10); dirty=true;
      say("Badge: "+achievements[i]+" +10", "happy");
    }
  }
  function beep(hz,ms) {
    if (!state || !state.sound || !audio) return;
    try { audio.tone(hz,ms); } catch (toneErr) { audio=null; }
  }
  function say(msg,pose) {
    notice=msg; noticeEnd=time()+2800; anim=pose||"idle"; animEnd=time()+1920;
  }
  function changed(msg,pose) {
    meters(); badges();
    if(evolved || (lastStage && stage()>lastStage)) {msg="EVOLUTION / "+stageName();pose="evolve";}
    lastStage=stage();evolved=false;say(msg,pose);dirty=true;
    save(); if(!saved) say("SAVE FAILED - retry in SYSTEM","sad");
    beep(800,35);
  }
  function rx(x) { return Math.floor((x-offsetX)*sx); }
  function ry(y) { return Math.floor((y-offsetY)*sy); }
  function rect(x,y,w,h,c) {
    if(w<=0 || h<=0) return;
    surface.drawFillRect(rx(x),ry(y),Math.max(1,Math.floor(w*sx)),Math.max(1,Math.floor(h*sy)),c);
  }
  function outline(x,y,w,h,c) { surface.drawRect(rx(x),ry(y),Math.max(1,Math.floor(w*sx)),Math.max(1,Math.floor(h*sy)),c); }
  function line(x,y,x2,y2,c) { surface.drawLine(rx(x),ry(y),rx(x2),ry(y2),c); }
  function txt(s,x,y,c,size) {
    surface.setTextSize(size||1); surface.setTextColor(c);
    if(typeof surface.setTextAlign==="function") surface.setTextAlign("left","top");
    if(typeof surface.drawString==="function") surface.drawString(String(s),rx(x),ry(y));
    else if(typeof surface.drawText==="function") surface.drawText(String(s),rx(x),ry(y));
    else { surface.setCursor(rx(x),ry(y)); surface.print(String(s)); }
  }
  function panel(x,y,w,h) { rect(x,y,w,h,C.panel); outline(x,y,w,h,C.border); }
  function base(title,sub) {
    surface=d; offsetX=0; offsetY=0; d.fill(C.bg);
    rect(0,0,320,24,C.deep); rect(0,23,320,1,C.border);
    txt(title,8,4,C.mint,2); if(sub) txt(sub,202,8,C.dim,1);
  }
  function footer(s) { rect(0,150,320,20,C.deep); txt(s,8,155,C.dim,1); }
  function bar(label,v,y,color) {
    txt(label,182,y,C.dim,1); txt(Math.floor(v)+"",286,y,C.ink,1);
    rect(182,y+9,126,5,C.deep); rect(182,y+9,Math.floor(126*v/100),5,v<20?C.red:color);
  }
  function mood() {
    if(state.sleep) return "sleep";
    if(time()<animEnd && anim!=="idle") return anim;
    if(state.trip && state.left>0) return "fly";
    if(state.hp<35 || state.food<20 || state.clean<20 || state.energy<15) return "sad";
    if(state.trip) return "happy";
    if(state.joy<25) return "sad";
    return "idle";
  }
  // Pose layers share one small framebuffer. All coordinates are 320x170.
  var wave=[0,1,2,2,3,3,2,1,0,-1,-2,-2,-3,-3,-2,-1];
  function star(x,y,c) {rect(x-3,y,8,2,c);rect(x,y-3,2,8,c);rect(x,y,2,2,C.white);}
  function heart(x,y) {
    rect(x-5,y,4,3,C.pink);rect(x+1,y,4,3,C.pink);rect(x-5,y+2,10,3,C.pink);
    rect(x-3,y+5,6,2,C.pink);rect(x-1,y+7,2,2,C.pink);rect(x-4,y+1,2,2,C.white);
  }
  function backdrop(r,p,pose) {
    var fly=pose==="fly", dark=pose==="sleep", i,x,y;
    rect(8,28,162,100,fly||dark?0x0845:[0x10E9,0x126B,0x210D,0x1090][r]);
    if(fly) {
      for(i=0;i<18;i++) {
        x=12+(i*47+1440-p*(i%3+1)*5)%144;y=33+(i*29)%88;
        rect(x,y,2+i%3*4,2,[C.dim,C.violet,C.aqua][i%3]);
      }
      rect(10,120,158,3,C.panel);rect(10,120,Math.floor(158*(1-state.left/duration(state.trip))),3,C.gold);
      return;
    }
    if(r===0) {
      outline(17,35,144,72,0x226E);
      rect(21,39,136,55,0x0845);
      rect(24,66,130,27,0x114C);rect(42,57,94,12,0x114C);
      rect(24,65,130,3,0x2BB6);rect(42,56,94,3,0x2BB6);
      for(i=0;i<2;i++) {
        x=14+i*134;rect(x,72,16,37,C.border);rect(x+2,76,12,30,C.deep);
        for(y=0;y<4;y++)rect(x+4,79+y*7,8,3,(Math.floor(p/3)+i+y)%4?0x24B0:C.mint);
      }
    } else if(r===1) {
      rect(24,41,20,20,0xAFFB);rect(28,37,12,28,0xAFFB);
      rect(10,90,158,20,0x1B2C);rect(10,81,38,12,0x1B2C);rect(125,75,43,20,0x1B2C);
      for(i=0;i<6;i++) {
        x=15+i*27;y=85+i%3*6;rect(x,y,3,110-y,0x24EB);
        rect(x-4,y+6,10,4,C.mint);star(x,y+wave[(p+i)%16],i%2?C.pink:C.gold);
      }
    } else if(r===2) {
      for(i=0;i<9;i++) {
        x=11+i*17;y=52+(19*i)%40;
        rect(x,y,16,110-y,i%2?0x494F:0x312E);rect(x,y,16,2,i%2?C.pink:C.violet);
        rect(x+3,y+6,4,4,(i+p)%7?C.aqua:C.ink);rect(x+9,y+6,4,4,C.gold);
      }
    } else {
      for(i=0;i<26;i++) {
        x=11+i*6;y=52+wave[(i+Math.floor(p/2))%16]*4;
        rect(x,y,6,31,0x2257);rect(x,y,6,9,0x2B59);rect(x,y,6,3,C.mint);
      }
      rect(10,93,158,17,0x194B);
    }
    for(i=0;i<9;i++)rect(16+(i*49)%142,32+(i*17)%29,2,2,(p+i)%8?C.dim:C.white);
    rect(9,110,160,17,dark?C.deep:C.floor);rect(9,109,160,2,dark?C.dim:[C.aqua,C.mint,C.pink,C.violet][r]);
    for(i=0;i<5;i++)line(27+i*31,112,12+i*38,126,C.border);
    rect(9,118,160,1,C.border);
  }
  function pet(cx,cy,sp,st,pose,p) {
    var main=colors[sp], shade=shadows[sp], ink=C.deep, f=p%16, w=wave[f], i,j;
    var nap=pose==="sleep", joy=pose==="happy"||pose==="love"||pose==="evolve";
    var fly=pose==="fly", sad=pose==="sad", eat=pose==="eat", walk=pose==="idle"&&p>=16&&p<32;
    var hat=state?state.gear:0, hop=joy?[0,2,5,8,9,7,4,0][f%8]:0;
    var x=cx+(walk?w*4:fly?w*2:0), y=cy+(nap?6:sad?4:fly?w:walk?-Math.abs(w):Math.floor(w/2))-hop;
    var foot=nap?0:walk?w:0, look=walk?(f<4||f>11?3:-3):fly?3:0;
    if(!fly) {
      rect(x-30+hop,cy+26,60-2*hop,4,ink);rect(x-22+hop,cy+30,44-2*hop,2,ink);
    } else {
      rect(x-57-w,y+9,37+w,9,C.pink);rect(x-47+w,y+11,27-w,5,C.gold);
    }
    // Tail, fins and ears.
    rect(x+19,y+10,20,7,shade);rect(x+33,y+w,7,15-w,shade);
    rect(x+31,y-5+w,11,10,main);rect(x+33,y-4+w,5,3,C.white);
    if(st>=3) for(i=-1;i<=1;i+=2) {
      j=x+i*35;rect(j-6,y-9+w,12,18,shade);rect(j+i*5-5,y-16+w,10,17,main);
      rect(j+i*5-3,y-13+w,6,4,C.white);
    }
    if(sp===1) {
      rect(x-3,y-32,6,17,shade);rect(x-18,y-34+w,16,9,main);
      rect(x+2,y-37-w,17,11,main);rect(x+10,y-35-w,6,3,C.white);
      rect(x-10,y-29,20,5,shade);
    } else if(sp===0) {
      for(i=-1;i<=1;i+=2) {
        j=x+i*19;rect(j-7,y-28,14,14,shade);
        rect(j-5+i*2,y-34+i*w,10,13,main);rect(j-3,y-29+i*w,6,7,C.pink);
      }
    } else {
      for(i=-1;i<=1;i++) {
        j=x+i*14;rect(j-6,y-28,12,15,shade);
        rect(j-4+w,y-37+Math.abs(i)*6,8,14,C.pink);
        rect(j-2,y-30+Math.abs(i)*6,5,11,main);
      }
    }
    // Rounded case, faceplate and independently moving paws.
    rect(x-21,y-23,42,49,ink);rect(x-27,y-18,54,39,ink);rect(x-30,y-12,60,26,ink);
    rect(x-19,y-20,38,43,shade);rect(x-24,y-15,48,33,shade);
    rect(x-19,y-20,38,34,main);rect(x-24,y-15,48,28,main);rect(x-27,y-10,54,20,main);
    rect(x-14,y-18,20,3,C.white);rect(x+8,y-18,4,3,C.white);
    rect(x-22,y-8,44,17,ink);rect(x-18,y-12,36,25,ink);
    for(i=-1;i<=1;i+=2) {
      j=x+11*i+look;
      if(nap || (!joy && p%24===12)) rect(j-5,y,10,2,main);
      else if(joy) {rect(j-5,y-3,10,3,main);rect(j-3,y-6,6,3,main);rect(j-5,y,2,2,main);rect(j+3,y,2,2,main);}
      else {
        rect(j-4,y-7+(sad?4:0),8,sad?6:11,main);rect(j-3,y-6+(sad?4:0),3,3,C.white);
      }
      rect(x+16*i-3,y+5,6,3,C.pink);
      rect(x+i*14-6,y+22+i*foot,12,6,main);
      rect(x+i*14-6,y+27+i*foot,12,2,shade);
    }
    if(eat && f%4<2)rect(x-4,y+4,8,7,C.pink);
    else {rect(x-3,y+(sad?5:7),6,2,main);if(joy){rect(x-5,y+5,2,3,main);rect(x+3,y+5,2,3,main);}}
    if(st>=2 || hat===2) {
      rect(x-24,y+14,48,5,hat===2?C.pink:C.violet);rect(x-21,y+18,7,9,hat===2?C.red:shade);
      rect(x-4,y+14,8,7,C.gold);
    }
    if(st===4 || pose==="evolve") for(i=0;i<4;i++)star(x+(i%2?49:-49),cy-27+(p*4+i*17)%51,i%2?C.gold:C.mint);
    if(hat===1) {
      rect(x-14,y-29,28,10,C.gold);for(i=-1;i<=1;i++)rect(x+i*11-3,y-35,6,9,C.gold);
      rect(x-3,y-28,6,6,C.pink);
    }
    if(hat===3) {
      j=cy-26+w;rect(cx-62,j,19,5,C.violet);rect(cx-56,j-3,7,11,C.ink);rect(cx-54,j,3,3,C.aqua);
    }
    if(nap) {txt("z",cx+34,cy-19-w,C.mint,1);txt("Z",cx+43,cy-38-w,C.aqua,2);}
    if(sad)rect(x+12,y+4+f%7,3,6,C.aqua);
    if(joy) {heart(cx+41,cy-17-f);heart(cx-39,cy-22+(f+7)%16);}
    if(eat) {
      j=x-47+Math.min(47,f*5);
      if(f<11){rect(j-6,y+4,12,9,C.red);rect(j-3,y+1,7,4,C.mint);rect(j-4,y+5,3,3,C.white);}
      else star(x+27,y-14,C.gold);
    }
    if(pose==="wash"||pose==="repair") for(i=0;i<6;i++) {
      j=cy+19-(i*13+p*4)%58;
      if(pose==="wash"){outline(cx-46+i*17,j,9,9,C.aqua);rect(cx-44+i*17,j+2,3,2,C.white);}
      else star(cx-43+i*17,j,C.mint);
    }
  }
  function habitat(force) {
    try { drawHabitat(force); } catch (renderErr) {
      if(!sprite) throw renderErr;
      sprite=null;surface=d;offsetX=0;offsetY=0;lastPose="";drawHabitat(true);
    }
  }
  function drawHabitat(force) {
    var pose=mood(), phase=state.motion?Math.floor(time()/120)%48:0;
    if(state.motion && time()<animEnd && pose===anim) phase=clamp(16-Math.ceil((animEnd-time())/120),0,15);
    var key=pose+":"+phase+":"+stage()+":"+state.room+":"+state.gear;
    if(!force && key===lastPose) return; lastPose=key;
    if(sprite) { surface=sprite; offsetX=8; offsetY=28; }
    backdrop(state.room,phase,pose);
    pet(89,82,state.species,stage(),pose,phase);
    outline(8,28,162,100,C.border);
    if(sprite) { sprite.pushToDisplay(Math.floor(8*sx),Math.floor(28*sy)); surface=d; offsetX=0; offsetY=0; }
  }
  function stats() {
    rect(176,28,136,100,C.panel); outline(176,28,136,100,C.border);
    bar("FOOD",state.food,33,C.gold); bar("MOOD",state.joy,51,C.pink);
    bar("POWER",state.energy,69,C.aqua); bar("CLEAN",state.clean,87,C.mint);
    bar("HEALTH",state.hp,105,C.red);
  }
  function statusLine() {
    rect(8,130,304,16,C.bg);
    var s=!saved?"SD error / SYSTEM > Save now":time()<noticeEnd?notice:state.trip?(state.left>0?"Expedition: "+countdown()+" left":"Expedition ready!"):state.sleep?"Resting...":state.hp<35?"Low HP / CARE > Emergency dock":state.qCare===3||state.qWin===2||state.qTrip?"Reward ready / PROFILE > Contracts":stageName()+" / "+traits[state.trait]+" / "+rooms[state.room];
    txt(s,8,133,time()<noticeEnd?C.gold:C.dim,1);
  }
  function homeNav() {
    rect(0,150,320,20,C.deep);
    var i,x;
    for(i=0;i<actions.length;i++) {
      x=i*53+2;
      if(i===homeIndex) {rect(x,151,51,17,C.mint); txt(actions[i],x+3,156,C.deep,1);}
      else txt(actions[i],x+3,156,C.dim,1);
    }
  }
  function homeHeader() {
    rect(0,0,320,23,C.deep); txt(state.name,8,4,C.mint,2);
    txt("LV "+level(),139,6,C.ink,1);
    rect(139,17,42,2,C.border);rect(139,17,level()===99?42:Math.floor(state.xp%100*0.42),2,C.mint);
    txt("$"+state.coins,194,8,C.gold,1);
    txt(saved?"SD OK":"SAVE ERR",257,8,saved?C.mint:C.red,1);
  }
  function home() { base("","");homeHeader();habitat(true);stats();statusLine();homeNav(); }
  function list(title,items,desc) {
    base(title,"$"+state.coins+"  LV "+level());
    var first=Math.max(0,Math.min(index-4,items.length-5)), i,j,y;
    for(i=first;i<items.length && i<first+5;i++) {
      j=i-first; y=29+j*20;
      rect(8,y,304,18,i===index?C.mint:C.panel);
      txt((i===index?"> ":"  ")+items[i],12,y+5,i===index?C.deep:C.ink,1);
    }
    rect(8,131,304,15,C.bg); txt(time()<noticeEnd?notice:desc,8,134,C.gold,1);
    footer("Wheel: select   Click: OK   Back: home");
  }
  function hatch() {
    base("BYTEPET 2.0","ORBIT / NEW SIGNAL");
    txt("Choose your companion",8,30,C.ink,1);
    var i;
    for(i=0;i<3;i++) {
      var x=8+i*103;
      panel(x,45,98,93);
      if(i===hatchSpecies) outline(x,45,98,93,C.mint);
      pet(x+49,94,i,1,"idle",i===hatchSpecies?4:0);
      txt(species[i],x+20,125,colors[i],1);
    }
    txt(perks[hatchSpecies],8,140,C.gold,1);
    footer("Wheel: species   Click: hatch   Back: exit");
  }
  function progress() {return [state.qCare,state.qWin,state.qTrip];}
  function journal() {
    var i,n,x,y,p=progress();
    if(index===1) {
      base("CONTRACTS","Claimed "+state.contracts);
      for(i=0;i<3;i++) {
        n=p[i]===targets[i]?C.mint:C.aqua;y=32+32*i;
        txt(missions[i],12,y,n,1);txt(p[i]+"/"+targets[i],148,y,C.ink,1);
        txt("+"+bonuses[i]+" $ & XP",215,y,C.gold,1);
        rect(12,y+13,296,6,C.panel);rect(12,y+13,Math.floor(296*p[i]/targets[i]),6,n);
      }
      txt(time()<noticeEnd?notice:"Click to collect all completed contracts",12,133,C.gold,1);
    } else if(index===2) {
      base("RELICS","Research cargo");
      for(i=0;i<6;i++) {
        x=9+i%3*102;y=31+Math.floor(i/3)*47;
        panel(x,y,96,42);n=state.relic&(1<<i);
        if(n) {star(x+48,y+13,[C.gold,C.mint,C.aqua,C.violet,C.red,C.pink][i]);outline(x+39,y+4,19,19,C.border);}
        else txt("?",x+45,y+10,C.dim,1);
        txt(relics[i],x+20,y+28,n?C.ink:C.dim,1);
      }
      txt(state.relic===63?"Aurora bay unlocked / SYSTEM > Room":"Get all six to unlock Aurora bay",10,132,C.gold,1);
    } else {
      base("DNA",state.name);
      txt(traits[state.trait],10,32,C.mint,2);
      txt(boosts[state.trait],10,55,C.ink,1);txt(perks[state.species],10,69,C.ink,1);
      txt("Gear / "+gear[state.gear],10,85,C.gold,1);
      txt("Orbit record / "+state.bestLock+" of 8",10,101,C.aqua,1);
      txt(["","Next / LV 5","Next / LV 12","Stellar / LV 20 + 75 bond","Stellar / max form"][stage()],10,129,C.gold,1);
      pet(245,82,state.species,stage(),"idle",0);
    }
    footer((index+1)+"/4   Wheel: pages   Back: home");
  }
  function claim() {
    var p=progress(),i,total=0,fields=["qCare","qWin","qTrip"];
    for(i=0;i<3;i++)if(p[i]===targets[i]) {
      total+=bonuses[i];state.contracts++;state[fields[i]]=0;
    }
    if(!total){reject("No completed contracts yet");return;}
    credit(total);addXP(total);celebrate("Contract payout +"+total+" $ & XP","happy");
  }
  function profile() {
    if(index>0) { journal();return; }
    base("PROFILE","LV "+level()+"  $"+state.coins);
    panel(8,28,148,116); panel(162,28,150,116);
    txt(state.name+" / "+species[state.species],14,34,C.mint,1);
    txt(stageName(),14,48,C.ink,1);
    txt("XP "+state.xp+"  Bond "+Math.floor(state.bond),14,62,C.ink,1);
    rect(14,75,135,5,C.deep);rect(14,75,Math.floor(state.xp%100*1.35),5,C.aqua);
    txt("Age "+Math.floor(state.age/3600000)+"h "+Math.floor(state.age/60000)%60+"m",14,85,C.dim,1);
    txt("Care "+state.cares+"  Trips "+state.trips,14,98,C.dim,1);
    txt("Wins "+state.wins,14,111,C.dim,1);
    txt("P:"+state.bestPulse+" M:"+state.bestMemory+" C:"+state.bestCatch,14,128,C.gold,1);
    txt("ACHIEVEMENTS",170,34,C.ink,1);
    var i; for(i=0;i<6;i++) txt((state.badges&(1<<i)?"[+] ":"[ ] ")+achievements[i],170,50+i*14,state.badges&(1<<i)?C.mint:C.dim,1);
    footer("1/4  Wheel: quests, relics, DNA    Back: home");
  }
  function show() {
    if(screen==="home") home();
    else if(screen==="hatch") hatch();
    else if(screen==="care") list("CARE",care,"Food "+state.rations+"  Treat "+state.treats+"  Kit "+state.kits);
    else if(screen==="arcade") list("ARCADE",arcade,"Play to earn credits and XP");
    else if(screen==="travel") list("TRAVEL",travel,tripText());
    else if(screen==="cargo") list("CARGO",["Salvage / credits + kit","Research / relics + food","Back"],"Choose one reward. Both give XP.");
    else if(screen==="shop") list("MARKET",market(),"Rations "+state.rations+"  Treats "+state.treats+"  Kits "+state.kits);
    else if(screen==="profile") profile();
    else if(screen==="settings") list("SYSTEM",["Sound: "+(state.sound?"ON":"OFF"),"Offline time: "+(state.offline?"ON":"OFF"),"Animation: "+(state.motion?"ON":"OFF"),"Name: "+state.name,"Room: "+rooms[state.room],"Save now","Exit game","Back"],clockOK(time())?"RTC / offline up to 6h":"No RTC / offline time paused");
    else if(screen==="game") drawGame();
    else if(screen==="exit") list("SAVE & EXIT",["Continue playing","Save and exit","Exit without saving"],"Use save and exit for safety");
  }
  function go(s) { screen=s;index=0;lastPose="";noticeEnd=0;show(); }
  function back() { if(screen==="game") go("arcade"); else if(screen==="cargo") go("travel"); else if(screen==="home") go("exit"); else if(screen==="hatch") running=false; else go("home"); }
  function reject(msg) { say(msg,"sad");beep(220,35);show(); }
  function doCare() {
    var i=index;
    if(i===7) {go("home");return;}
    if(i===6) {
      if(state.hp>=35 && state.energy>=10 && state.food>=20) {reject("Use only when critically low");return;}
      state.hp=Math.max(40,state.hp);state.energy=Math.max(20,state.energy);
      state.food=Math.max(30,state.food);state.sleep=0;
      celebrate("Dock rescue complete","repair");return;
    }
    if(i!==4 && state.sleep) {reject("Wake your pet first");return;}
    if(i===0) {
      if(!state.rations || state.food>=95) {reject("Need ration / already full");return;}
      state.rations--;state.food+=30;state.joy+=3;
    } else if(i===1) {
      if(!state.treats || state.joy>=98) {reject("Need treat / already happy");return;}
      state.treats--;state.joy+=28;state.food+=8;
    } else if(i===2) {
      if(state.clean>=95) {reject("Already clean");return;}
      state.clean+=40;state.joy+=4;
    } else if(i===3) {
      if(state.petWait>0) {reject("Bond cooldown: "+Math.ceil(state.petWait/1000)+"s");return;}
      state.petWait=30000;state.joy+=12;state.bond+=3;
    } else if(i===4) {
      if(state.trip) {reject("Pet is on expedition");return;}
      state.sleep=state.sleep?0:1;celebrate(state.sleep?"Good night!":"Good morning!","happy");return;
    } else if(i===5) {
      if(!state.kits || state.hp>=95) {reject("Need kit / already healthy");return;}
      state.kits--;state.hp+=40;
    }
    var xp=state.species===1?10:8;
    state.cares++;state.qCare=Math.min(3,state.qCare+1);
    state.bond+=state.trait===1?3:1;addXP(xp);
    celebrate("Care complete! +"+xp+" XP",["eat","eat","wash","love","happy","repair"][i]);
  }
  function celebrate(msg,pose) {
    changed(msg,pose);screen="home";index=0;lastPose="";home();
  }
  function market() {
    var a=shop.slice(0),i;
    for(i=1;i<=2;i++)if(state.owned&(1<<i))a[2+i]=rooms[i]+" / equip";
    for(i=1;i<=3;i++)if(state.closet&(1<<i))a[4+i]=gear[i]+(state.gear===i?" / worn":" / equip");
    return a;
  }
  function doShop() {
    var i=index,cost=[9,7,15,45,75,30,25,60,0][i],r=i-2,g=i-4;
    if(i===9) {go("home");return;}
    if(i===8) {state.gear=0;celebrate("Gear removed","idle");return;}
    if(i===3||i===4) {if(state.owned&(1<<r))cost=0;}
    if(i>=5 && (state.closet&(1<<g)))cost=0;
    if(state.coins<cost) {reject("Not enough credits");return;}
    if((i===0&&state.rations>96)||(i===1&&state.treats>=99)||(i===2&&state.kits>=99)) {reject("Inventory full");return;}
    state.coins-=cost;
    if(i===0)state.rations+=3;
    if(i===1)state.treats++;
    if(i===2)state.kits++;
    if(i>=5) {state.gear=g;state.closet|=1<<g;celebrate(gear[g]+" equipped","happy");return;}
    if(i>=3) {state.room=r;state.owned|=1<<r;celebrate(rooms[r],"happy");return;}
    changed("Purchase complete","happy");show();
  }
  function countdown() {
    var s=Math.ceil(state.left/1000);
    return Math.floor(s/60)+":"+(s%60<10?"0":"")+s%60;
  }
  function tripText() {
    if(state.trip)return state.left?"Returning in "+countdown():"Ready / select Claim cargo";
    return state.trait===2?"Curious / routes take 20% less time":"Research cargo yields 1 / 2 / 3 relics";
  }
  function duration(n) {return [0,120000,480000,900000][n]*(state.trait===2?0.8:1);}
  function doTravel() {
    if(index===4) {go("home");return;}
    if(index===3) {
      if(!state.trip || state.left>0) {reject("No completed expedition");return;}
      go("cargo");return;
    }
    var cost=[12,25,40][index];
    if(index===2 && level()<5) {reject("Comet unlocks at LV 5");return;}
    if(state.trip || state.sleep || state.energy<cost || state.hp<30 || state.food<20) {reject("Pet busy or needs care");return;}
    state.trip=index+1;state.left=duration(state.trip);
    state.energy-=cost;state.food-=6;
    celebrate("Mission launched / "+countdown(),"fly");
  }
  function cargo() {
    if(index===2) {go("travel");return;}
    if(!state.trip||state.left>0){go("home");return;}
    var t=state.trip,n=[0,16,42,82][t]+rand(10*t),i,j,left=[],msg="",count=0;
    if(index===0) {
      n+=10*t;state.kits=Math.min(99,state.kits+1);msg="Salvage";
    } else {
      for(i=0;i<6;i++)if(!(state.relic&(1<<i)))left.push(i);
      while(count<t && left.length) {
        j=rand(left.length);state.relic|=1<<left[j];msg=relics[left[j]];left.splice(j,1);count++;
      }
      if(!count) {n+=12*t;msg="Archive bonus";}
      else if(state.relic===63) {state.owned|=8;state.room=3;msg="Aurora bay unlocked";}
      else if(count>1)msg=count+" new relics";
      state.rations=Math.min(99,state.rations+t);
    }
    if(state.species===2)n=Math.floor(n*1.2);
    state.trip=0;state.left=0;state.trips++;state.qTrip=1;credit(n);addXP(n);
    celebrate(msg+" / +"+n+" $ & XP","happy");
  }
  function doSettings() {
    if(index===0) state.sound=state.sound?0:1;
    else if(index===1) state.offline=state.offline?0:1;
    else if(index===2) state.motion=state.motion?0:1;
    else if(index===3) {
      var i=0;
      for(i=0;i<names.length;i++) if(names[i]===state.name) break;
      state.name=names[i===names.length?0:(i+1)%names.length];
    } else if(index===4) {
      do {state.room=(state.room+1)%4;} while(!(state.owned&(1<<state.room)));
    } else if(index===5) {save();say(saved?"Saved successfully":"Save failed","idle");show();return;}
    else if(index===6) {go("exit");return;}
    else {go("home");return;}
    changed("Setting updated","idle");show();
  }
  // Judge the visible cursor, so a slow panel cannot shift an accepted hit.
  function lockReset() {
    var g=game;
    g.start=time();g.last=g.start;g.target=64+rand(192);g.width=30-2*g.score;g.pos=18;
  }
  function lockField(full) {
    var g=game,period=1900-g.score*130;
    if(full) {
      txt("LOCKS "+g.score+"/8",15,39,C.mint,1);txt("MISS "+g.misses+"/3",240,39,C.pink,1);
      for(var i=0;i<8;i++)rect(16+i*36,55,33,5,i<g.score?C.mint:C.border);
      txt("Click when the needle crosses the zone",22,121,C.dim,1);
    }
    var cycle=Math.max(0,time()-g.start)%period;
    g.pos=18+Math.floor(284*(1-Math.abs(2*cycle/period-1)));
    rect(12,72,296,36,C.bg);rect(16,81,288,18,C.border);
    rect(g.target-g.width,81,2*g.width+1,18,C.mint);rect(g.target,81,1,18,C.deep);
    rect(g.pos-2,73,5,34,C.white);rect(g.pos-4,73,9,4,C.gold);
  }
  function lockHit() {
    var g=game;
    if(Math.abs(g.pos-g.target)<=g.width) {g.score++;beep(960,25);}
    else {g.misses++;beep(180,25);}
    if(g.score===8||g.misses===3){gameFinish(g.score,g.score===8?"Perfect orbit!":"Locks: "+g.score);return;}
    lockReset();drawGame();
  }
  // Four arcade games, event-driven and interruptible.
  function startGame(kind) {
    if(state.sleep || state.trip || state.energy<8 || state.hp<25) {reject("Pet busy or needs power");return;}
    game={kind:kind, phase:"intro", until:0, start:0, score:0, round:0, lane:1, target:1,
          seq:[], step:0, pick:0, item:0, y:0, last:0, misses:0, msg:""};
    go("game");
  }
  function gameFinish(score,msg) {
    var g=game;
    if(g.phase==="end") return;
    var reward=0,xp=0;
    if(score>0) {
      if(g.kind===0) {reward=score<250?20:score<500?14:8;xp=10; if(!state.bestPulse||score<state.bestPulse) state.bestPulse=score;}
      if(g.kind===1) {reward=score*5;xp=score*4;state.bestMemory=Math.max(state.bestMemory,score);}
      if(g.kind===2) {reward=score*3;xp=score*2;state.bestCatch=Math.max(state.bestCatch,score);}
      if(g.kind===3) {reward=score*4;xp=score*3;state.bestLock=Math.max(state.bestLock,score);}
      if(state.trait===0)reward+=3;
      state.wins++;state.qWin=Math.min(2,state.qWin+1);
    }
    if(state.species===0)reward=Math.floor(reward*1.2);
    state.energy-=8;state.joy+=Math.min(20,4+reward);credit(reward);addXP(xp);meters();badges();save();
    lastStage=stage();g.phase="end";g.msg=evolved?"EVOLUTION!":msg;evolved=false;g.reward=reward;g.xp=xp;beep(600,50);drawGame();
  }
  function drawGame() {
    var g=game, title=["PULSE","MEMORY","DRONE CATCH","ORBIT LOCK"][g.kind];base(title,"ARCADE");
    if(g.phase==="intro") {
      txt(["Wait for GREEN. Then click!","Watch pattern, repeat with wheel.","Move drone. Catch falling chips.","Click in mint. 8 locks / 3 misses."][g.kind],12,49,C.ink,1);
      txt("Each round uses 8 power.",12,69,C.dim,1);
      txt("CLICK TO START",12,105,C.mint,2);
    } else if(g.phase==="end") {
      txt(g.msg,12,49,C.mint,2);
      txt("Reward +"+g.reward+" credits / +"+g.xp+" XP",12,78,C.gold,1);
      txt(saved?"Progress saved":"SAVE FAILED",12,96,saved?C.dim:C.red,1);
      txt("Click to return",12,116,C.ink,1);
    } else if(g.kind===0) {
      rect(12,35,296,104,g.phase==="signal"?C.mint:C.red);
      txt(g.phase==="signal"?"CLICK NOW!":"WAIT...",30,70,C.deep,3);
    } else if(g.kind===1) {
      txt("Round "+(g.round+1)+" / 6",12,31,C.ink,1);
      txt(g.phase==="observe"?"WATCH":g.phase==="gap"?"WATCH":"REPEAT "+(g.step+1)+"/"+g.seq.length,205,31,C.gold,1);
      var i;
      for(i=0;i<4;i++) {
        var col=[C.aqua,C.pink,C.gold,C.mint][i], x=12+i*75;
        var active=g.phase==="observe"?g.seq[g.step]===i:g.phase==="input"?g.pick===i:false;
        rect(x,55,70,75,active?col:C.panel);outline(x,55,70,75,col);
        txt(String(i+1),x+27,76,active?C.deep:col,3);
      }
    } else if(g.kind===2) {
      txt("Catch "+g.score+" / 12",12,31,C.ink,1);txt("Miss "+g.misses+" / 4",216,31,C.gold,1);
      for(var j=0;j<3;j++) {outline(30+j*90,46,80,90,C.border);}
      drawCatchField();
    } else if(g.kind===3) {lockField(true);}
    footer("Wheel: move   Click: select   Back: cancel");
  }
  function drawCatchField() {
    var g=game, i;
    for(i=0;i<3;i++) rect(31+i*90,47,78,88,C.panel);
    rect(63+g.target*90,49+Math.floor(g.y),14,9,C.gold);
    rect(48+g.lane*90,124,44,8,C.aqua);
    rect(60+g.lane*90,120,20,4,C.mint);
  }
  function memoryStart() {
    var g=game;g.seq.push(rand(4));g.step=0;g.phase="observe";g.until=time()+600;drawGame();
  }
  function gameInput(key) {
    var g=game,t=time();
    if(g.phase==="end") {if(key==="sel")go("arcade");return;}
    if(g.phase==="intro") {
      if(key!=="sel")return;
      if(g.kind===0) {g.phase="wait";g.until=t+1200+rand(2600);drawGame();}
      if(g.kind===1) memoryStart();
      if(g.kind===3) {g.phase="run";lockReset();drawGame();}
      if(g.kind===2) {g.phase="run";g.target=rand(3);g.y=0;g.last=t;drawGame();}
      return;
    }
    if(g.kind===3 && key==="sel") {lockHit();return;}
    if(g.kind===0 && key==="sel") {
      if(g.phase==="wait") gameFinish(0,"Too early!");
      else if(g.phase==="signal") {var rt=Math.max(1,t-g.start);gameFinish(rt,"Reaction: "+rt+" ms");}
    }
    if(g.kind===1 && g.phase==="input") {
      if(key==="prev")g.pick=(g.pick+3)%4;
      if(key==="next")g.pick=(g.pick+1)%4;
      if(key==="sel") {
        if(g.pick!==g.seq[g.step]) {gameFinish(g.round,"Memory: "+g.round);return;}
        g.step++;
        if(g.step>=g.seq.length) {
          g.round++;
          if(g.round>=6) {gameFinish(g.round,"Perfect circuit!");return;}
          memoryStart();return;
        }
      }
      drawGame();
    }
    if(g.kind===2 && g.phase==="run") {
      if(key==="prev")g.lane=Math.max(0,g.lane-1);
      if(key==="next")g.lane=Math.min(2,g.lane+1);
      if(key==="prev"||key==="next")drawCatchField();
    }
  }
  function gameTick(t) {
    var g=game;
    if(g.kind===3 && g.phase==="run" && t-g.last>=35) {g.last=t;lockField(false);return;}
    if(g.kind===0 && g.phase==="wait" && t>=g.until) {
      g.phase="signal";drawGame();g.start=time();g.until=g.start+2500;
    } else if(g.kind===0 && g.phase==="signal" && t>=g.until) gameFinish(0,"Signal missed");
    else if(g.kind===1 && t>=g.until && (g.phase==="observe"||g.phase==="gap")) {
      if(g.phase==="observe") {g.phase="gap";g.until=t+220;}
      else {g.step++;if(g.step>=g.seq.length) {g.phase="input";g.step=0;g.pick=0;} else {g.phase="observe";g.until=t+600;}}
      drawGame();
    } else if(g.kind===2 && g.phase==="run" && t-g.last>=55) {
      var dt=Math.min(250,t-g.last);g.last=t;
      g.y+=dt*(0.050+g.score*0.004);
      if(g.y>=62) {
        if(g.lane===g.target)g.score++;else g.misses++;
        if(g.score>=12 || g.misses>=4) {gameFinish(g.score,"Caught "+g.score+" chips");return;}
        g.y=0;g.target=rand(3);drawGame();
      } else drawCatchField();
    }
  }
  function action(key) {
    if(key==="esc") {back();return;}
    if(screen==="hatch") {
      if(key==="prev")hatchSpecies=(hatchSpecies+2)%3;
      if(key==="next")hatchSpecies=(hatchSpecies+1)%3;
      if(key==="sel") {state=fresh(hatchSpecies);lastTick=time();lastStage=stage();celebrate(traits[state.trait]+" / "+boosts[state.trait],"happy");return;}
      hatch();return;
    }
    if(screen==="game") {gameInput(key);return;}
    if(screen==="home") {
      if(key==="prev") homeIndex=(homeIndex+5)%6;
      if(key==="next") homeIndex=(homeIndex+1)%6;
      if(key==="sel") {go(["care","arcade","travel","shop","profile","settings"][homeIndex]);return;}
      homeNav();return;
    }
    if(screen==="profile") {
      if(key==="sel") {if(index===1) claim();else go("home");return;}
      index=(index+(key==="next"?1:3))%4;noticeEnd=0;profile();return;
    }
    var count={care:care.length,arcade:arcade.length,cargo:3,travel:travel.length,shop:shop.length,settings:settings.length,exit:3}[screen];
    if(key==="prev")index=(index+count-1)%count;
    if(key==="next")index=(index+1)%count;
    if(key==="sel") {
      if(screen==="care") {doCare();return;}
      if(screen==="arcade") {if(index===arcade.length-1)go("home");else startGame(index);return;}
      if(screen==="travel") {doTravel();return;}
      if(screen==="cargo") {cargo();return;}
      if(screen==="shop") {doShop();return;}
      if(screen==="settings") {doSettings();return;}
      if(screen==="exit") {
        if(index===0)go("home");
        else if(index===1) {if(save())running=false;else reject("Save failed; retry or cancel");}
        else running=false;
        return;
      }
    }
    show();
  }
  function poll() {
    if(k.getEscPress())return "esc";
    if(k.getSelPress())return "sel";
    if(k.getPrevPress())return "prev";
    if(k.getNextPress())return "next";
    return "";
  }
  // Optional small offscreen habitat buffer. Safe direct-drawing fallback.
  try {
    if(typeof d.Sprite==="function") {
      var sp=new d.Sprite(Math.floor(162*sx),Math.floor(100*sy));
      if(typeof sp.pushToDisplay==="function" && typeof sp.drawFillRect==="function" && typeof sp.drawRect==="function" && typeof sp.drawLine==="function" && typeof sp.setTextSize==="function" && typeof sp.setTextColor==="function" && (typeof sp.drawString==="function"||typeof sp.drawText==="function"))sprite=sp;
    }
  } catch (spriteErr) {sprite=null;}
  state=load();lastTick=time();lastCommit=lastTick;
  if(state) {
    lastStage=stage();
    // Limit catch-up to six hours. Invalid RTC never penalizes the pet.
    var elapsed=clockOK(lastTick)&&clockOK(state.t)?Math.max(0,lastTick-state.t):0;
    if(state.offline && elapsed>0)tick(Math.min(elapsed,21600000));
    if(elapsed>0||dirty)save();
    if(imported)say(saved?"1.x save imported / original safe":"Import OK / SD write failed","happy");
    screen="home";home();
  } else { screen="hatch";hatch(); }
  while(running) {
    var t=time(), key=poll();
    if(t<lastTick) {lastTick=t;lastCommit=t;nextDraw=t;noticeEnd=0;animEnd=0;if(screen==="game")go("arcade");}
    if(state && t-lastTick>=1000) {tick(Math.min(60000,t-lastTick));lastTick=t;badges();}
    if(key && (key!==lastKey || ((key==="prev"||key==="next") && t-lastKeyTime>135))) {
      action(key);lastKeyTime=t;
    }
    lastKey=key;
    if(!running)break;
    if(state && dirty && t-lastCommit>=60000 && screen!=="game")save();
    if(screen==="home") {
      if(t>=nextDraw) {habitat(false);nextDraw=t+(sprite?115:210);}
      var sec=Math.floor(t/1000);
      if(sec!==lastSecond) {stats();homeHeader();statusLine();lastSecond=sec;}
    } else if(screen==="game") gameTick(t);
    else if(screen==="travel" && Math.floor(t/1000)!==lastSecond) {
      lastSecond=Math.floor(t/1000);rect(8,131,304,15,C.bg);txt(t<noticeEnd?notice:tripText(),8,134,C.gold,1);
    }
    delay(25);
  }
  d.fill(C.bg);txt("BYTEPET",8,8,C.mint,2);txt(saved?"See you, operator!":"Progress not saved",8,38,C.ink,1);
  delay(250);
})();
