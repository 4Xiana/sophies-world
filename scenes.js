/* Original procedural game art. Static scenery is cached; animation stays in world coordinates. */
class WorldRenderer {
  constructor(canvas, mini) {
    this.canvas=canvas; this.mini=mini; this.g=canvas.getContext("2d");
    this.camera={x:0,y:0}; this.scale=1; this.width=0;this.height=0; this.seed=34;
    this.palettes={
      forest:["#26483c","#315342","#1d3d34","#47644b","#182f2b"],
      cave:["#3d3c38","#555145","#2e3430","#6d6652","#202c2a"],
      clock:["#46534c","#536256","#354b43","#7e7c5d","#203a32"],
      harbor:["#374f4d","#56736a","#253e41","#81927b","#173635"],
      archive:["#43594f","#5b6a58","#334c45","#899077","#203b34"],
      edge:["#466157","#668274","#34574f","#a2ab87","#213e3b"]
    };
    this.resize();
  }
  rnd(){this.seed=(Math.imul(1664525,this.seed)+1013904223)>>>0;return this.seed/4294967296}
  range(a,b){return a+(b-a)*this.rnd()}
  rect(g,x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
  ellipse(g,x,y,rx,ry,c){g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fill()}
  poly(g,c,pts){g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fillStyle=c;g.fill()}
  line(g,c,w,pts){g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.strokeStyle=c;g.lineWidth=w;g.stroke()}
  glow(g,x,y,r,color){
    const grad=g.createRadialGradient(x,y,0,x,y,r);grad.addColorStop(0,color);grad.addColorStop(1,"transparent");
    this.ellipse(g,x,y,r,r,grad);
  }
  resize(){
    const r=this.canvas.getBoundingClientRect();this.width=r.width;this.height=r.height;
    const d=Math.min(devicePixelRatio||1,1.7);
    this.canvas.width=Math.round(r.width*d);this.canvas.height=Math.round(r.height*d);this.dpr=d;
    this.scale=r.width<701?.83:Math.min(1.17,Math.max(.8,r.height/840));
  }
  load(level){
    this.level=level;this.seed=122323+level.title.charCodeAt(0);
    const c=document.createElement("canvas");c.width=WorldData.W;c.height=WorldData.H;
    const g=c.getContext("2d"), p=this.palettes[level.biome];this.palette=p;
    this.rect(g,0,0,c.width,c.height,p[0]);
    for(let y=0;y<960;y+=24)for(let x=0;x<1536;x+=24){
      this.rect(g,x,y,24,24,this.rnd()>.94?p[1]+"35":p[0]);
      for(let k=0;k<8;k++)this.rect(g,x+this.range(0,24),y+this.range(0,24),this.range(1,4),1,this.rnd()>.5?"#b6c4910c":"#12292219");
    }
    // A wide meandering trail links the usable garden, while the tree canopy frames it.
    g.lineCap="round";g.lineJoin="round";
    this.line(g,p[2],119,[[168,768],[456,672],[672,576],[888,504],[1272,360]]);
    this.line(g,p[3]+"49",83,[[168,768],[456,672],[672,576],[888,504],[1272,360]]);
    this.line(g,p[3]+"22",68,[[456,672],[312,504],[312,240]]);
    this.line(g,p[3]+"22",65,[[888,504],[1104,696],[1272,720]]);
    if(level.biome==="cave"||level.biome==="archive"||level.biome==="clock"){
      for(let y=168;y<820;y+=48)for(let x=168;x<1392;x+=48){
        this.rect(g,x,y,45,45,p[2]+"48");
        this.rect(g,x+2,y+2,42,40,p[1]+"60");
        this.rect(g,x+2,y+2,42,2,"#b5b99113");
      }
    }
    for(let i=0;i<360;i++){
      const x=this.range(108,1430),y=this.range(160,850);
      if(level.river&&x>level.river.x-18&&x<level.river.x+level.river.w+18)continue;
      this.ellipse(g,x,y,this.range(1,4),this.range(1,2),i%3?"#c3bd8950":"#dfa7879a");
      if(i%4===0){this.line(g,"#78a26645",1,[[x,y+6],[x,y-1]]);this.ellipse(g,x+3,y-1,3,1,"#879b6681");}
    }
    // Broken grass strokes and soft moss islands keep the ground organic rather than tiled.
    for(let i=0;i<110;i++){
      const x=this.range(130,1410),y=this.range(165,850),r=this.range(12,44);
      this.ellipse(g,x,y,r,r*.4,p[1]+"39");
      for(let j=0;j<10;j++){
        const xx=x+this.range(-r,r),yy=y+this.range(-r*.4,r*.4);
        this.line(g,this.rnd()>.5?"#87a86f40":"#192f2940",1,[[xx-2,yy+2],[xx,yy-4],[xx+2,yy-2]]);
      }
    }
    this.decor=[];
    for(let x=32;x<1560;x+=37){
      for(let y of [this.range(60,116),this.range(903,950)])this.decor.push({x:x+this.range(-17,17),y,h:this.range(55,103),kind:level.biome==="cave"?"rock":"tree"});
    }
    for(let y=169;y<872;y+=48)for(let x of [this.range(4,70),this.range(1470,1530)])this.decor.push({x,y,h:this.range(59,112),kind:level.biome==="cave"?"rock":"tree"});
    for(let i=0;i<24;i++){
      const x=this.range(375,1350),y=this.range(95,153);
      this.decor.push({x,y,h:this.range(73,143),kind:level.biome==="cave"?"rock":"tree"});
    }
    if(level.biome==="forest"){
      this.decor.push({x:855,y:760,h:107,kind:"tree"},{x:1010,y:390,h:117,kind:"tree"},{x:1130,y:572,h:71,kind:"tree"});
      for(const [x,y,h] of [[530,283,108],[689,311,91],[1320,746,101],[1271,659,82],[186,717,110],[199,653,92],[660,814,95],[722,831,74],[1162,282,98],[117,369,108]])this.decor.push({x,y,h,kind:"tree"});
    }
    for(let i=0;i<20;i++){
      const x=this.range(100,1450),y=this.range(180,850);
      this.ellipse(g,x,y,12,4,"#112a2335");
      this.ellipse(g,x,y-3,9,5,p[1]);
      this.rect(g,x-4,y-5,9,2,"#d4d0a51e");
    }
    this.background=c;
    this.motes=Array.from({length:55},()=>({x:this.range(80,1450),y:this.range(130,880),phase:this.range(0,6.28),speed:this.range(.3,1.1),size:this.range(1,2.1)}));
    this.fog=Array.from({length:9},()=>({x:this.range(-300,1600),y:this.range(180,800),r:this.range(140,300),phase:this.range(0,6.28)}));
  }
  tree(g,o){
    const {x,y,h}=o;
    this.ellipse(g,x+12,y+9,h*.43,h*.19,"#0c242780");
    this.rect(g,x-6,y-h*.26,12,h*.28,"#685845");this.rect(g,x-5,y-h*.26,4,h*.28,"#8a7654");
    const colors=["#173932","#204839","#2c5640","#386146","#466c4c"];
    for(let j=0;j<5;j++){
      const a=(5-j)/5, w=h*(.42-a*.15), bottom=y-h*(.23+j*.095),top=bottom-h*.47;
      this.poly(g,colors[j],[[x,top],[x+w*.27,bottom-h*.22],[x+w*.5,bottom-h*.18],[x+w,bottom],[x+w*.1,bottom-4],[x-w*.91,bottom-2],[x-w*.48,bottom-h*.18],[x-w*.25,bottom-h*.21]]);
      this.line(g,"#aac4881b",2,[[x,top+9],[x-w*.31,bottom-h*.22],[x-w*.65,bottom-7]]);
    }
    this.ellipse(g,x+4,y-h*.57,4,2,"#adbe811f");
  }
  rock(g,o){
    const w=o.h*.43,x=o.x,y=o.y;
    this.ellipse(g,x+8,y+7,w+6,w*.48,"#12292c8c");
    this.poly(g,"#586258",[[x-w,y-4],[x-w*.75,y-w],[x+w*.2,y-w*1.25],[x+w,y-w*.65],[x+w*.86,y+1],[x-w*.42,y+5]]);
    this.poly(g,"#71816a",[[x-w,y-4],[x-w*.75,y-w],[x+w*.2,y-w*1.25],[x+w*.3,y-w*.43],[x-w*.42,y+5]]);
    this.line(g,"#a3aa7e51",2,[[x-w*.6,y-w*.86],[x+w*.1,y-w*1.1]]);
  }
  structure(g,o){
    const {x,y,w,h,kind}=o;
    this.rect(g,x+10,y+12,w,h,"#0b27296b");
    if(kind==="rocks"){
      for(let j=0;j<Math.ceil(w/48);j++)this.rock(g,{x:x+27+j*44,y:y+h*.64,h:h*.7});
    }else if(kind==="shelves"){
      this.rect(g,x,y,w,h,"#334138");this.rect(g,x,y-7,w,h,"#6a6246");
      for(let row=0;row<h;row+=32){
        this.rect(g,x,y+row,w,6,"#342f29");
        for(let col=7;col<w-8;col+=12){this.rect(g,x+col,y+row+9,9,17,["#93734d","#698269","#8e6554","#626c66"][(col+row)%4]);this.rect(g,x+col,y+row+12,9,2,"#debe8660");}
      }
    }else{
      this.rect(g,x,y,w,h,"#60503a");this.rect(g,x,y+h-17,w,17,"#836648");
      for(let j=0;j<w/21;j++)this.rect(g,x+j*21,y+h-17,1,17,"#b7a27336");
      this.poly(g,"#3c3b33",[[x-12,y+h*.45],[x+w*.5,y-66],[x+w+14,y+h*.45],[x+w*.5,y+h*.66]]);
      this.poly(g,"#626245",[[x-12,y+h*.45],[x+w*.5,y-66],[x+w*.5,y+h*.66]]);
      for(let j=0;j<5;j++)this.line(g,"#b7ab774d",2,[[x+j*15,y+h*.35-j*14],[x+w*.48,y+h*.55-j*19]]);
      for(let j=0;j<2;j++){let xx=x+22+j*(w-76);this.rect(g,xx,y+h-12,24,18,"#e2c58c");this.rect(g,xx+11,y+h-12,2,18,"#715d3c");this.glow(g,xx+12,y+h,58,"#f9c77b35");}
      this.rect(g,x+w*.52,y+h-11,26,22,"#423e2c");
    }
  }
  object(g,o,engine,time){
    const s=engine.levelState, flag=s.flags, x=o.x,y=o.y;
    const point=engine.objectPosition(o);g.save();g.translate(point.x,point.y);
    let active=engine.objectActive(o), symbol="";
    this.ellipse(g,3,7,o.type==="gate"?36:23,8,"#092a296b");
    const r=(x,y,w,h,c)=>this.rect(g,x,y,w,h,c);
    const el=(x,y,a,b,c)=>this.ellipse(g,x,y,a,b,c);
    const line=(c,w,pts)=>this.line(g,c,w,pts);
    switch(o.type){
      case "mailbox":
        r(-4,-4,8,24,"#8b7350");r(-21,-38,42,30,"#a56b4d");r(-21,-38,42,6,"#c7996a");r(-18,-32,34,2,"#d2ae76");r(-11,-24,23,3,"#513e30");r(20,-39,3,23,"#dfbf76");r(21,-39,13,7,"#d7a15c");
        symbol=flag.letter?"✓":"✉";break;
      case "item":
        if(s.taken.includes(o.id)){active=false;break}
        r(-24,-8,48,18,"#675d43");r(-26,-13,52,8,"#8f8260");r(-18,5,5,10,"#4f4c3a");r(14,5,5,10,"#4f4c3a");
        el(0,-23+Math.sin(time*2)*3,16,10,"#e6cf91");
        symbol=WorldData.items.find(i=>i.id===o.item)?.symbol||"✧";break;
      case "hollow":
        r(-17,-10,34,24,"#6c543e");el(0,-9,12,12,"#172e29");line("#bba16b",2,[[-14,-5],[-13,10]]);
        if(flag.revealed){this.glow(g,0,-7,45,"#f1cc826e");symbol=flag.key?"✓":"⚿"}break;
      case "npc":
        r(-9,-21,20,28,"#586752");r(-6,-41,15,19,"#c6a475");r(-12,-44,27,7,"#775f43");r(-3,-8,4,17,"#413d30");r(5,-8,4,17,"#413d30");symbol="…";break;
      case "sign":
        r(-3,-10,6,27,"#7f7050");r(-24,-35,48,25,"#a7966c");r(-20,-31,40,17,"#766e50");line("#d8c797",2,[[-12,-26],[12,-26]]);line("#d8c797",2,[[-12,-19],[3,-19]]);symbol="≡";break;
      case "gate":
        r(-42,-42,84,41,"#3b4e46");r(-45,-52,20,52,"#69836b");r(25,-52,20,52,"#69836b");r(-43,-67,86,17,"#899a73");r(-41,-66,82,3,"#c5cca354");
        if(!engine.solved()){for(let j=-20;j<24;j+=10)r(j,-50,4,49,"#c0ae73");symbol="⌑"}
        else{this.glow(g,0,-29,82,"#ceeba172");el(0,-24,22,30,"#abd49a8a");symbol="→"}
        break;
      case "crate":
        r(-23,-30,46,37,"#95794e");r(-23,-30,46,5,"#bfaa70");r(14,-25,9,32,"#705d40");r(-20,-25,30,28,"#a48a5a");
        line("#574d37",4,[[-18,-24],[9,0]]);line("#574d37",4,[[9,-24],[-18,0]]);symbol="↔";break;
      case "plate":
        el(0,0,30,18,"#7f7b50");el(0,-2,25,15,flag.plate?"#d5df99":"#b3a36a");line("#d6cf91",2,[[-13,-2],[0,-10],[13,-2],[0,5],[-13,-2]]);active=false;break;
      case "emitter":
        r(-7,-17,14,25,"#b1a069");r(-22,6,44,6,"#797957");el(0,-27,20,20,"#4d634e");el(0,-27,14,14,engine.level===4||flag.plate?"#f8e3a7":"#899376");symbol="☼";break;
      case "mirror":
        r(-5,-18,10,27,"#a58e5d");r(-25,6,50,7,"#6a714b");el(0,-26,26,25,"#b19b6c");el(0,-26,21,20,"#689d9388");
        line("#e2ead4",4,s.mirrors[o.id]===0?[[-15,-11],[15,-42]]:[[-15,-42],[15,-11]]);symbol="↻";break;
      case "receiver":case "observatory":
        r(-26,-40,52,44,"#718374");r(-24,-43,48,7,"#a1aa81");el(0,-23,17,16,flag.beam?"#f4e1a4":"#294c43");
        if(flag.beam)this.glow(g,0,-23,66,engine.level===4?(s.filter==="red"?"#f6ab8578":s.filter==="blue"?"#a5e1f477":"#fff4ba5b"):"#fff4ba77");
        symbol=o.type==="observatory"?"◉":flag.beam?"✓":"✦";break;
      case "clock":
        r(-22,-39,44,45,"#8d7750");el(0,-35,26,26,"#d8c68f");el(0,-35,20,20,"#575f46");line("#efdfb0",2,[[0,-51],[0,-35],[-7,-42]]);symbol="♫";break;
      case "pad":
        el(0,0,31,20,"#5c6753");el(0,-4,25,17,s.pressed.includes(o.index)?"#d1db9d":"#989d70");
        if(engine.padFlash===o.index)this.glow(g,0,-12,100,"#ecda947c");
        symbol=o.symbol;g.fillStyle=s.pressed.includes(o.index)?"#f6e6b1":"#bacda4";break;
      case "valve":
        r(-5,-15,10,28,"#6e775d");el(0,-24,24,22,"#586c5b");el(0,-24,18,16,"#a8a573");
        line("#4a6051",4,[[-16,-24],[16,-24]]);line("#4a6051",4,[[0,-40],[0,-7]]);symbol=flag[o.id]?"✓":"↻";break;
      case "bell":
        r(-4,-44,8,53,"#817550");r(-25,-49,50,6,"#a18e5b");this.poly(g,"#d3ba78",[[-8,-42],[8,-42],[16,-16],[21,-10],[-21,-10],[-16,-16]]);
        r(-20,-14,40,4,"#f0d399");r(-2,-11,4,8,flag.bell?"#b69461":"#545641");symbol=flag.bell?"✓":"♪";break;
      case "console":
        r(-28,-26,56,32,"#596b58");this.poly(g,"#939773",[[-28,-26],[27,-26],[27,-9],[-28,-9]]);el(-13,-19,6,6,"#ccbc80");el(13,-19,6,6,"#b4c79b");symbol="⚙";break;
      case "lighthouse":
        el(7,4,39,18,"#122d328c");this.poly(g,"#b4b797",[[-24,4],[-16,-105],[17,-105],[24,4]]);
        r(-20,-63,40,16,"#927767");r(-23,-125,46,25,"#546d61");r(-18,-121,36,16,flag.solved?"#f7e5aa":"#909e86");
        this.poly(g,"#394f47",[[-29,-125],[0,-148],[29,-125]]);r(-6,-23,12,27,"#4d6359");
        if(flag.solved)this.glow(g,0,-113,173,"#ffeeb75b");symbol=flag.solved?"✓":"";break;
      case "memory":
        if(s.memories.includes(o.index)){active=false;break}
        this.glow(g,0,-15,34,"#dbe3a92d");this.poly(g,"#e9dab0",[[0,-28],[13,-15],[0,-1],[-13,-15]]);
        this.poly(g,"#b3c998",[[0,-28],[0,-1],[-13,-15]]);symbol="";break;
      case "anchor":
        el(0,0,30,14,"#75988a");r(-18,-48,36,48,"#869c84");r(-18,-48,36,5,"#c4c7a5");
        if(s.reveals.includes(o.index)){symbol=s.anchors.includes(o.index)?"✓":"∞";this.glow(g,0,-30,70,s.anchors.includes(o.index)?"#d9e6b853":"#efe1b153")}
        else symbol="";break;
      case "manuscript":
        r(-44,-7,88,23,"#667b6b");this.poly(g,"#d9cd9f",[[-48,-15],[-31,-41],[0,-25],[0,4]]);
        this.poly(g,"#efe3b6",[[0,-25],[33,-41],[48,-15],[0,4]]);line("#887658",1,[[-31,-27],[-10,-17]]);
        line("#887658",1,[[10,-17],[33,-27]]);this.glow(g,0,-20,engine.solved()?155:65,"#ffe6a84b");symbol="✎";break;
    }
    if(active&&symbol){
      g.font=(o.type==="pad"?"25px":"14px")+" Georgia,serif";g.textAlign="center";g.textBaseline="middle";
      const y=o.type==="pad"?-5:-62;
      if(o.type!=="pad"){el(0,y,12,12,"#15392fe8");el(0,y,13,13,"#d9cb8540");el(0,y,11,11,"#143b31");}
      g.fillStyle="#f1e4b4";g.fillText(symbol,0,y);
    }
    if(engine.near===o&&active){
      const name=o.name;g.font="12px 'PingFang SC',sans-serif";const w=g.measureText(name).width+22;
      r(-w/2,23,w,23,"#122e28ee");g.fillStyle="#efdbac";g.textAlign="center";g.fillText(name,0,38);
    }
    g.restore();
  }
  character(g,p,time,moving,dashing){
    g.save();g.translate(p.x,p.y);g.scale(1.2,1.2);
    const stride=moving?Math.sin(time*(dashing?23:12)):0,bob=moving?Math.abs(stride)*2:Math.sin(time*2)*.4;
    this.ellipse(g,0,3,17,8,"#0a22277a");
    // Boots, satchel, rust-red coat, hood, and a swinging lantern.
    this.rect(g,-9,-2+stride*4,7,9,"#354239");this.rect(g,3,-2-stride*4,7,9,"#354239");
    this.rect(g,-9,6+stride*4,8,3,"#1d2e2c");this.rect(g,3,6-stride*4,8,3,"#1d2e2c");
    this.poly(g,"#9d5746",[[0,-35-bob],[-12,-22-bob],[-16,0],[-8,4],[11,2],[15,-18-bob],[8,-32-bob]]);
    this.poly(g,"#c97c59",[[-4,-28-bob],[-11,-16-bob],[-12,1],[-5,2],[2,-20-bob]]);
    this.poly(g,"#6c4e3c",[[5,-23-bob],[13,-14-bob],[17,0],[6,3]]);
    this.ellipse(g,0,-39-bob,13,14,"#a4624e");this.ellipse(g,1,-39-bob,8,9,"#efd4a1");
    this.poly(g,"#bd7957",[[-13,-39-bob],[-11,-49-bob],[0,-55-bob],[11,-48-bob],[15,-35-bob],[8,-40-bob],[5,-48-bob],[-4,-47-bob],[-7,-38-bob]]);
    this.rect(g,3,-39-bob,2,2,"#454b33");this.line(g,"#ddac78",2,[[-1,-26-bob],[9,-12],[10,0]]);
    const side=p.facing.x<0?-1:1,lx=side*(22+stride*2),ly=-12-bob;
    this.line(g,"#855542",5,[[side*9,-22-bob],[lx,ly-6]]);
    this.rect(g,lx-5,ly,10,13,"#d4b66f");this.rect(g,lx-3,ly+2,6,8,"#ffedaf");
    this.rect(g,lx-6,ly-2,12,3,"#666546");this.rect(g,lx-6,ly+12,12,3,"#666546");
    this.line(g,"#baa073",1,[[lx-4,ly],[lx-4,ly-7],[lx+4,ly-7],[lx+4,ly]]);
    this.glow(g,lx,ly+6,47,"#ffd18b41");
    g.restore();
  }
  toScreen(x,y){return {x:(x-this.camera.x)*this.scale,y:(y-this.camera.y)*this.scale}}
  toWorld(x,y){return {x:x/this.scale+this.camera.x,y:y/this.scale+this.camera.y}}
  draw(e,time,dt){
    const g=this.g,p=e.player;
    const vw=this.width/this.scale,vh=this.height/this.scale;
    const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
    const cx=clamp(p.x-vw*.48,0,Math.max(0,1536-vw)),cy=clamp(p.y-vh*.54,0,Math.max(0,960-vh));
    const smooth=1-Math.exp(-dt*7);
    this.camera.x+=(cx-this.camera.x)*smooth;this.camera.y+=(cy-this.camera.y)*smooth;
    if(!e.started){this.camera.x=clamp(460-vw*.28,0,Math.max(0,1536-vw));this.camera.y=clamp(560-vh*.5,0,Math.max(0,960-vh));}
    g.setTransform(this.dpr,0,0,this.dpr,0,0);g.clearRect(0,0,this.width,this.height);
    g.save();g.scale(this.scale,this.scale);g.translate(-this.camera.x,-this.camera.y);
    g.drawImage(this.background,0,0);
    const lev=e.level,flags=e.levelState.flags;
    if(lev.river){
      const r=lev.river;
      this.rect(g,r.x,144,r.w,720,"#284f52");this.rect(g,r.x+9,144,r.w-18,720,"#316769");
      for(let i=0;i<55;i++){
        const y=160+i*12;const x=r.x+25+Math.sin(time*.8+i*.8)*14;
        this.rect(g,x,y,80+Math.sin(i)*55,1,"#87b6a34a");this.rect(g,r.x+14,y+4,42,1,"#133f4466");
      }
      this.rect(g,r.x-8,144,8,720,"#69897d");this.rect(g,r.x+r.w,144,8,720,"#69897d");
      const bridge=e.bridgeOpen();
      for(let x=r.x-12;x<r.x+r.w+12;x+=24){
        this.rect(g,x,r.bridgeY-35,22,70,bridge?"#9d9d77":"#415d51");
        this.rect(g,x,r.bridgeY-32,20,3,bridge?"#d8d4a154":"#718d6f35");
      }
      if(bridge){this.line(g,"#b9d18b",3,[[r.x-10,r.bridgeY-37],[r.x+r.w+12,r.bridgeY-37]]);}
    }
    if(e.levelIndex===5){
      const a=e.levelState.anchors;
      for(const o of lev.objects.filter(o=>o.type==="anchor")){
        const alpha=a.includes(o.index)?.07:.25;
        this.line(g,`rgba(232,211,159,${alpha})`,2,[[o.x,o.y-24],[672,502]]);
      }
    }
    for(const beam of e.beams){
      const col=e.levelIndex===4?(e.levelState.filter==="red"?"#f0ab8c":e.levelState.filter==="blue"?"#aed9ed":"#f4e2ab"):"#f4cb7e";
      g.save();g.shadowBlur=16;g.shadowColor=col;this.line(g,col+"aa",7,beam);this.line(g,"#fff8d5",2,beam);g.restore();
      for(let i=0;i<3;i++){
        const k=(time*.32+i/3)%1,x=beam[0][0]+(beam[1][0]-beam[0][0])*k,y=beam[0][1]+(beam[1][1]-beam[0][1])*k;
        this.ellipse(g,x,y,3,3,col);
      }
    }
    if(e.destination){this.ellipse(g,e.destination.x,e.destination.y,10,5,"#dfd2a655");this.ellipse(g,e.destination.x,e.destination.y,4,2,"#efdaa5");}
    for(const trail of e.trails)this.ellipse(g,trail.x,trail.y,4,2,`rgba(215,199,139,${trail.life*.25})`);
    const drawables=[
      ...this.decor.map(o=>({y:o.y,draw:()=>o.kind==="tree"?this.tree(g,o):this.rock(g,o)})),
      ...lev.solids.map(o=>({y:o.y+o.h,draw:()=>this.structure(g,o)})),
      ...lev.objects.filter(o=>o.type!=="plate").map(o=>({y:e.objectPosition(o).y,draw:()=>this.object(g,o,e,time)})),
      {y:p.y,draw:()=>this.character(g,p,time,e.moving,e.dashTime>0)}
    ];
    for(const o of lev.objects.filter(o=>o.type==="plate"))this.object(g,o,e,time);
    drawables.sort((a,b)=>a.y-b.y).forEach(o=>o.draw());
    this.glow(g,p.x,p.y-15,e.focusTime>0?230:105,e.focusTime>0?"#ffdda837":"#ffe2a612");
    for(const a of this.motes){
      const x=a.x+Math.sin(time*a.speed+a.phase)*16,y=a.y+Math.cos(time*.5+a.phase)*11;
      this.glow(g,x,y,11,"#dbe2a410");this.ellipse(g,x,y,a.size,a.size,`rgba(238,220,152,${.2+(Math.sin(time+a.phase)+1)*.22})`);
    }
    for(const s of e.particles){
      this.ellipse(g,s.x,s.y,s.size*s.life,s.size*s.life,s.color);
    }
    // Slowly drifting low mist, painted after sprites to connect them to the scenery.
    if(!e.reducedMotion)for(const f of this.fog){
      g.save();g.translate(f.x+Math.sin(time*.06+f.phase)*80,f.y);g.scale(1,.19);this.glow(g,0,0,f.r,"#b6d5ad16");g.restore();
    }
    g.restore();
    if(e.focusTime>0){
      const pp=this.toScreen(p.x,p.y-15),radius=210*this.scale;
      const gr=g.createRadialGradient(pp.x,pp.y,25,pp.x,pp.y,radius);
      gr.addColorStop(0,"#ffe09c10");gr.addColorStop(.86,"#d9cf9012");gr.addColorStop(1,"#d9cf9000");
      this.ellipse(g,pp.x,pp.y,radius,radius,gr);
    }
    this.minimap(e);
  }
  minimap(e){
    const g=this.mini.getContext("2d"),sx=186/1536,sy=116/960;
    g.clearRect(0,0,186,116);g.fillStyle="#1c4037";g.fillRect(0,0,186,116);
    g.save();g.scale(sx,sy);
    this.rect(g,96,144,1344,720,"#4c6854");
    if(e.level.river)this.rect(g,e.level.river.x,144,e.level.river.w,720,e.bridgeOpen()?"#547c6a":"#2a575d");
    for(const o of e.level.solids)this.rect(g,o.x,o.y,o.w,o.h,"#253e32");
    for(const o of e.level.objects){if(!e.objectActive(o)&&o.type!=="gate")continue;const pos=e.objectPosition(o);this.ellipse(g,pos.x,pos.y,o.type==="gate"?24:12,o.type==="gate"?24:12,o.type==="memory"?"#dce0b3":o.type==="gate"?"#efd090":"#b8ad79");}
    this.ellipse(g,e.player.x,e.player.y,23,23,"#d98760");this.ellipse(g,e.player.x,e.player.y,10,10,"#fff1b6");
    const c=this.camera;g.strokeStyle="#e3d3a277";g.lineWidth=8;g.strokeRect(c.x,c.y,this.width/this.scale,this.height/this.scale);g.restore();
  }
}
