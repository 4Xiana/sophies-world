(() => {
  "use strict";
  const $=id=>document.getElementById(id),D=WorldData;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const btn=(text,action,style="gold-button",attrs="")=>`<button type="button" class="${style}" data-action="${action}" ${attrs}>${text}</button>`;
  const key="unsigned-world.adventure.v2";
  const blankLevel=()=>({flags:{},taken:[],memories:[],mirrors:{mirrorA:1,mirrorB:0},crate:{x:624,y:720},pressed:[],sequence:0,reveals:[],anchors:[],records:[],filter:null});
  const blank=()=>({version:2,level:0,unlocked:0,levels:D.levels.map(blankLevel),bag:[],endings:[],position:null,playtime:0});
  function valid(a,max){return Array.isArray(a)&&a.length<=max&&new Set(a).size===a.length&&a.every(i=>Number.isInteger(i)&&i>=0&&i<max);}
  function readSave(){
    try{
      const s=JSON.parse(localStorage.getItem(key));
      if(!s||s.version!==2||!Number.isInteger(s.level)||!Number.isInteger(s.unlocked)||s.level<0||s.level>s.unlocked||s.unlocked>5||s.levels?.length!==6)return null;
      if(!valid(s.endings,3)||!Array.isArray(s.bag)||s.bag.length>9||!s.bag.every(i=>D.items.some(o=>o.id===i))||!Number.isFinite(s.playtime))return null;
      if(!s.levels.every((l,i)=>l&&l.flags&&typeof l.flags==="object"&&valid(l.memories,3)&&valid(l.anchors,3)&&valid(l.reveals,3)&&
        Array.isArray(l.taken)&&l.taken.every(id=>D.levels[i].objects.some(o=>o.id===id))&&
        Array.isArray(l.records)&&l.records.every(x=>["red","blue"].includes(x))&&
        l.crate&&Number.isFinite(l.crate.x)&&Number.isFinite(l.crate.y)&&
        [0,1].includes(l.mirrors?.mirrorA)&&[0,1].includes(l.mirrors?.mirrorB)&&valid(l.pressed,4)&&Number.isInteger(l.sequence)&&l.sequence>=0&&l.sequence<=4))return null;
      return s;
    }catch{return null}
  }
  class Adventure {
    constructor(){
      const saved=readSave();this.state=saved||blank();this.hasSave=!!saved;this.storage=true;
      this.started=false;this.keys=new Set();this.joy={x:0,y:0};this.player={x:456,y:672,facing:{x:0,y:-1}};
      this.stamina=100;this.dashTime=0;this.focusTime=0;this.focusCooldown=0;this.time=0;this.playingSequence=false;this.padFlash=-1;
      this.destination=null;this.route=[];this.target=null;this.near=null;this.moving=false;this.particles=[];this.trails=[];this.beams=[];
      this.toastTimer=null;this.saveTimer=0;this.selected=null;this.lastUI="";this.lastTime=0;this.frame=0;this.restore=null;
      this.reducedMotion=matchMedia("(prefers-reduced-motion: reduce)").matches;
      this.renderer=new WorldRenderer($("world"),$("minimap"));this.audio=new GameAudio();this.dialog=$("dialog");
      this.load(this.state.level,true);this.bind();this.updateHUD();
      if(saved)$("start-label").textContent="继续未完的旅程";
      requestAnimationFrame(t=>this.loop(t));
    }
    get levelIndex(){return this.state.level}
    get level(){return D.levels[this.state.level]}
    get levelState(){return this.state.levels[this.state.level]}
    get paused(){return !this.started||this.dialog.open||document.hidden}
    get active(){return !this.paused}
    start(){
      this.started=true;$("title-screen").hidden=true;$("game-shell").classList.remove("title-mode");$("world").focus({preventScroll:true});
      this.audio.unlock();this.reveal();
      if(!this.hasSave)this.show("雾林来信 · 序章","一个名字消失的夜晚",
        `<p>${this.level.intro}</p><p class="note">WASD / 方向键移动，E 交互，F 提灯，空格冲刺。也可以点击地面移动，点击物件会自动走近并调查。手机使用左下摇杆。</p><div class="dialog-buttons">${btn("开始探索","close")}</div>`);
      this.save();
    }
    load(i,resume=false){
      this.state.level=i;this.levelState.sequence=clamp(this.levelState.sequence,0,4);
      const pos=resume&&this.state.position;const [x,y]=this.level.spawn;
      this.player.x=pos&&Number.isFinite(pos.x)?clamp(pos.x,110,1420):x;
      this.player.y=pos&&Number.isFinite(pos.y)?clamp(pos.y,155,848):y;
      if(this.blocked(this.player.x,this.player.y,false)){this.player.x=x;this.player.y=y;}
      this.keys.clear();this.joy={x:0,y:0};this.destination=null;this.target=null;this.route=[];this.near=null;
      this.dashTime=0;this.focusTime=0;this.focusCooldown=0;this.particles=[];this.trails=[];this.selected=null;this.lastUI="";
      this.playingSequence=false;this.padFlash=-1;this.flashTime=0;
      this.renderer.load(this.level);this.updateMechanisms(false);this.buildTargets();this.updateHUD();
      if(this.started){this.reveal();this.save();}
    }
    save(){
      this.state.position={x:Math.round(this.player.x),y:Math.round(this.player.y)};
      try{localStorage.setItem(key,JSON.stringify(this.state));this.storage=true}catch{this.storage=false}
      $("save-state").textContent=this.storage?"● 自动存档":"此浏览器无法存档";
    }
    reveal(){
      $("reveal-theme").textContent=chapters[this.level.philosophy].theme;
      $("reveal-title").textContent=this.level.title;
      const el=$("chapter-reveal");el.classList.remove("show");void el.offsetWidth;el.classList.add("show");
      clearTimeout(this.revealTimer);this.revealTimer=setTimeout(()=>el.classList.remove("show"),2800);
    }
    toast(text){
      $("toast").textContent=text;$("toast").classList.add("show");
      clearTimeout(this.toastTimer);this.toastTimer=setTimeout(()=>$("toast").classList.remove("show"),3200);
    }
    show(kicker,title,html){
      if(!this.dialog.open)this.restore=document.activeElement;
      this.keys.clear();this.joy={x:0,y:0};$("joystick-knob").style.transform="";
      $("dialog-kicker").textContent=kicker;$("dialog-title").textContent=title;$("dialog-body").innerHTML=html;
      if(!this.dialog.open)this.dialog.showModal();
      $("dialog-title").tabIndex=-1;$("dialog-title").focus({preventScroll:true});this.dialog.scrollTop=0;this.audio.suspend();
    }
    close(){
      this.dialog.close();this.audio.resume();
      if(this.restore?.isConnected&&!this.restore.disabled)this.restore.focus({preventScroll:true});else $("world").focus({preventScroll:true});
      this.restore=null;
    }
    burst(x,y,color="#ead28f",n=25){
      if(this.reducedMotion)n=6;
      for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,v=35+Math.random()*100;
        this.particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-20,life:1,size:1.4+Math.random()*3,color});}
    }
    gain(id){
      if(!this.state.bag.includes(id))this.state.bag.push(id);
      this.audio.play("collect");this.burst(this.player.x,this.player.y-20);this.updateHUD();this.save();
    }
    objectPosition(o){return o.type==="crate"?this.levelState.crate:o}
    objectActive(o){
      if(o.type==="item")return !this.levelState.taken.includes(o.id);
      if(o.type==="memory")return !this.levelState.memories.includes(o.index);
      return !["plate","emitter"].includes(o.type);
    }
    solidRects(){
      const arr=this.level.solids.map(o=>({...o}));
      const river=this.level.river;
      if(river){
        if(this.bridgeOpen()){
          arr.push({x:river.x,y:144,w:river.w,h:river.bridgeY-43-144},{x:river.x,y:river.bridgeY+43,w:river.w,h:864-river.bridgeY-43});
        }else arr.push({x:river.x,y:144,w:river.w,h:720});
      }
      return arr;
    }
    blocked(x,y,crate=true,radius=12){
      if(x-radius<96||x+radius>1440||y-radius<144||y+radius>864)return true;
      if(this.solidRects().some(o=>x+radius>o.x&&x-radius<o.x+o.w&&y+radius>o.y&&y-radius<o.y+o.h))return true;
      if(crate&&this.levelIndex===1){const c=this.levelState.crate;if(Math.abs(x-c.x)<24+radius&&Math.abs(y-c.y)<24+radius)return true;}
      return false;
    }
    bridgeOpen(){return !!this.levelState.flags.north||this.levelState.flags.bridgeRemaining>0}
    walk(dx,dy){
      let moved=false;
      const attempt=(nx,ny)=>{
        if(this.levelIndex===1&&this.blocked(nx,ny)&&!this.blocked(nx,ny,false)){
          const c=this.levelState.crate;const near=Math.abs(nx-c.x)<36&&Math.abs(ny-c.y)<36;
          if(near&&this.pushCooldown<=0){
            const dd=Math.abs(dx)>Math.abs(dy)?{x:Math.sign(dx),y:0}:{x:0,y:Math.sign(dy)};
            this.pushCrate(dd.x,dd.y,false);this.pushCooldown=.2;
          }
        }
        if(!this.blocked(nx,ny)){this.player.x=nx;this.player.y=ny;return true;}
        return false;
      };
      if(Math.abs(dx)>.001)moved=attempt(this.player.x+dx,this.player.y)||moved;
      if(Math.abs(dy)>.001)moved=attempt(this.player.x,this.player.y+dy)||moved;
      return moved;
    }
    pushCrate(dx,dy,notify=true){
      const c=this.levelState.crate,nx=c.x+dx*48,ny=c.y+dy*48;
      if(this.blocked(nx,ny,false,24)){if(notify)this.toast("前面被挡住了，换一个方向。");return false}
      // Do not move the box into the player; shift the player behind it when directly pushing.
      if(Math.abs(this.player.x-nx)<35&&Math.abs(this.player.y-ny)<35){if(notify)this.toast("你站在木箱前面了，请先让开。");return false}
      c.x=nx;c.y=ny;this.audio.play("push");this.burst(nx,ny,"#c7aa74",8);this.updateMechanisms();this.save();return true;
    }
    navigate(x,y,target=null){
      if(!this.active)return;
      const start={x:Math.floor(this.player.x/48),y:Math.floor(this.player.y/48)};
      const centers=[];const max=target?96:40;
      for(let yy=3;yy<18;yy++)for(let xx=2;xx<30;xx++){
        const wx=xx*48+24,wy=yy*48+24;
        if(Math.hypot(wx-x,wy-y)<=max&&!this.blocked(wx,wy))centers.push([xx,yy]);
      }
      if(!centers.length){this.toast("这里无法落脚，试试旁边的路。");return}
      const wanted=new Set(centers.map(([x,y])=>`${x},${y}`)),sk=`${start.x},${start.y}`;
      const queue=[start],from=new Map([[sk,null]]);let found;
      for(let i=0;i<queue.length;i++){
        const p=queue[i],pk=`${p.x},${p.y}`;
        if(wanted.has(pk)){found=pk;break}
        for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
          const nx=p.x+dx,ny=p.y+dy,k=`${nx},${ny}`;
          if(from.has(k)||this.blocked(nx*48+24,ny*48+24))continue;
          if(dx&&dy&&(this.blocked((p.x+dx)*48+24,p.y*48+24)||this.blocked(p.x*48+24,(p.y+dy)*48+24)))continue;
          from.set(k,pk);queue.push({x:nx,y:ny});
        }
      }
      if(!found){this.toast(this.level.river?"河道还没开放，先去南侧船闸。":"暂时没有通路，看看附近的机关。");return}
      const route=[];for(let k=found;k!==sk;k=from.get(k)){const [x,y]=k.split(",").map(Number);route.unshift({x:x*48+24,y:y*48+24});}
      this.route=route;this.destination={x,y};this.target=target;
      if(target&&dist(this.player,this.objectPosition(target))<101){this.route=[];this.destination=null;this.target=null;this.interact(target);}
      else if(!route.length){this.destination=null;this.target=null;}
    }
    findNear(){
      return this.level.objects.filter(o=>this.objectActive(o)&&dist(this.player,this.objectPosition(o))<101)
        .sort((a,b)=>dist(this.player,this.objectPosition(a))-dist(this.player,this.objectPosition(b)))[0]||null;
    }
    buildTargets(){
      $("world-targets").innerHTML="";
      this.targets=this.level.objects.filter(o=>this.objectActive(o)).map(o=>{
        const b=document.createElement("button");b.type="button";b.className="world-object";
        b.dataset.object=o.id;b.setAttribute("aria-label",`前往并调查：${o.name}`);
        const span=document.createElement("span");span.textContent=o.name;b.append(span);
        b.addEventListener("click",()=>{const p=this.objectPosition(o);this.navigate(p.x,p.y,o)});
        $("world-targets").append(b);return {o,b};
      });
    }
    updateTargets(){
      for(const {o,b} of this.targets){
        const pp=this.objectPosition(o),p=this.renderer.toScreen(pp.x,pp.y-22);
        const visible=this.objectActive(o)&&p.x>15&&p.x<this.renderer.width-15&&p.y>15&&p.y<this.renderer.height-15;
        b.hidden=!visible;b.style.left=p.x+"px";b.style.top=p.y+"px";
      }
    }
    focus(){
      if(!this.active)return;
      if(!this.state.bag.includes("lens")){this.toast("提灯还缺一块镜片。先把破损镜片和松脂组合。");return}
      if(this.focusCooldown>0){this.toast("灯光正在恢复，稍等一会儿。");return}
      this.focusTime=3;this.focusCooldown=5;this.audio.play("focus");this.burst(this.player.x,this.player.y-20);
      this.scan();this.updateHUD();
    }
    scan(){
      if(this.focusTime<=0)return;
      if(this.levelIndex===0){
        const h=this.level.objects.find(o=>o.id==="hollow");
        if(dist(this.player,h)<205&&!this.levelState.flags.revealed){this.levelState.flags.revealed=true;this.toast("洞察显现：古树里藏着铜钥匙");this.burst(h.x,h.y-10);this.save();this.updateHUD();}
      }
      if(this.levelIndex===5){
        for(const o of this.level.objects.filter(o=>o.type==="anchor")){
          if(dist(this.player,o)<205&&!this.levelState.reveals.includes(o.index)){
            this.levelState.reveals.push(o.index);this.burst(o.x,o.y-30);this.toast(`${o.name}的文字浮出来了`);this.save();this.updateHUD();
          }
        }
      }
    }
    dash(){
      if(!this.active||this.stamina<32)return;
      this.stamina-=32;this.dashTime=.23;this.destination=null;this.route=[];this.target=null;this.burst(this.player.x,this.player.y, "#bfd3a6",10);
    }
    interact(o=this.near){
      if(!this.active||!o||dist(this.player,this.objectPosition(o))>103)return;
      const s=this.levelState,f=s.flags,close=`<div class="dialog-buttons">${btn("继续探索","close")}</div>`;
      if(o.type==="memory"){
        if(!s.memories.includes(o.index)){s.memories.push(o.index);this.audio.play("collect");this.burst(o.x,o.y-20);this.show("MEMORY FRAGMENT · 记忆碎片",o.name,`<p>${o.text}</p>${close}`);this.save();this.updateHUD();}
      }else if(o.type==="mailbox"){
        if(!f.letter){f.letter=true;this.gain("letter");}
        this.show("一封无署名的信","给还会追问的人",`<p>「如果这世界是一个故事，你会停在写好的句子里吗？」</p><p>信背面画着一块透镜、一团松脂和一棵古树。旁边的小字写着：修好透镜，装上提灯，让看不见的钥匙显现。</p>${close}`);
      }else if(o.type==="item"){
        if(s.taken.includes(o.id))return;
        s.taken.push(o.id);this.gain(o.item);const item=D.items.find(i=>i.id===o.item);this.toast(`获得 ${item.name} · 已放入背包`);this.updateHUD();
      }else if(o.type==="sign"||o.type==="npc"){
        this.show(o.type==="npc"?"林间交谈":"发现线索",o.name,`<p>${o.text}</p>${close}`);
      }else if(o.type==="hollow"){
        if(!f.revealed)this.toast("树洞里空空的。装好镜片，再试着用提灯洞察。");
        else if(!f.key){f.key=true;this.gain("key");this.toast("铜钥匙入手。东北方的石门正在等你。");}
        else this.toast("树洞的钥匙已经放入背包。");
      }else if(o.type==="gate"){
        if(!this.solved()){this.toast("门上的封印还在。完成当前目标，它才会回应。");return}
        this.state.unlocked=Math.max(this.state.unlocked,this.levelIndex+1);this.save();
        this.show("章节完成 · 新区域开放",this.level.title,`<p>${this.levelIndex===0?"钥匙转动，石门里传出风声。你第一次确定：迷雾背后，真的还有路。":"你亲手改变了机关的条件。门里的世界，开始有了另一种样子。"}</p><p class="note">${chapters[this.level.philosophy].note}</p><div class="dialog-buttons">${btn("继续探索本章","close","plain-button")}${btn("踏入下一章","next")}</div>`);
      }else if(o.type==="crate"){this.pushDialog();}
      else if(o.type==="mirror"){
        s.mirrors[o.id]=1-s.mirrors[o.id];this.audio.play("mirror");this.burst(o.x,o.y-20,"#bfd3a6",12);this.updateMechanisms();this.save();
        this.toast(`${o.name}已旋转 · 光路随之改变`);
      }else if(o.type==="receiver"){
        this.toast(f.beam?"鸟形石壁已经点亮，出口的封印松开了。":"石鸟还在暗处。让光经过两面镜子抵达这里。");
      }else if(o.type==="clock"){
        if(!this.playingSequence)this.playSequence();
      }else if(o.type==="pad"){
        if(this.playingSequence){this.toast("先听完整段乐句，再开始敲钟。");return}
        this.hitPad(o.index);
      }else if(o.type==="valve"){
        if(o.id==="south"){
          if(f.north){this.toast("北闸已固定桥面，潮汐桥现在一直开放。");return}
          f.south=true;f.bridgeRemaining=16;this.toast("南闸开启 · 潮汐桥开放 16 秒，去东岸固定北闸");this.audio.play("mirror");
        }else{f.north=true;f.bridgeRemaining=0;this.toast("北闸固定完成 · 潮汐桥永久开放");this.audio.play("open");}
        this.save();this.updateMechanisms();
      }else if(o.type==="bell"){
        if(!this.state.bag.includes("wedge")){this.toast("铜铃会随着装置响起。去工具箱找一块木楔。");return}
        f.bell=true;this.selected=null;this.toast("木楔卡住了铃舌 · 铜铃已静音");this.audio.play("push");this.save();this.updateHUD();
      }else if(o.type==="console"){
        if(!f.south||!f.north){this.toast("潮汐装置还没准备好。先开南闸，过桥开北闸。");return}
        if(!f.bell){this.toast("铃声还是能响，无法检验它是不是点灯的必要条件。先用木楔固定铜铃。");return}
        if(!f.solved){f.solved=true;this.audio.play("open");this.burst(1176,312,"#ffe4a1",50);this.save();this.updateHUD();}
        this.show("现场试验完成","灯亮了，铃却没有响",`<p>灯塔把港口照成了金色。你关闭了铃声，保留了发电装置；至少在这一次试验里，点灯不需要铜铃。</p><p class="note">${chapters[3].note}</p>${close}`);
      }else if(o.type==="lighthouse"){this.toast(f.solved?"灯塔已经重新点亮。":"灯塔等待一次真正的试验。");}
      else if(o.type==="observatory"){this.observe();}
      else if(o.type==="anchor"){
        if(!s.reveals.includes(o.index)){this.toast("石碑上没有文字。靠近它，使用洞察。");return}
        if(!s.anchors.includes(o.index)){s.anchors.push(o.index);this.burst(o.x,o.y-35,"#e8dcb3",40);this.audio.play("open");this.save();this.updateHUD();
          this.toast(`${o.name}已解开 · ${s.anchors.length} / 3`);}
        else this.toast("这座文字锚已经松开。");
      }else if(o.type==="manuscript"){
        if(!this.solved()){this.toast("先取笔，再照见并解开三座文字锚。");return}
        this.showEndings();
      }
    }
    pushDialog(){
      const p=this.levelState.crate,pressed=this.levelState.flags.plate;
      this.show("环境机关 · 木箱","让重量留在压板上",`<p>木箱的重量可以让火光持续亮起。金色压板位于起点右侧三格。也可以关掉面板，走到木箱旁直接推。</p><div class="push-grid">${btn("↑","push-up","plain-button")}${btn("←","push-left","plain-button")}${btn("↓","push-down","plain-button")}${btn("→","push-right","plain-button")}</div><p class="push-status" id="push-status">${pressed?"压板已点亮":"木箱位置："+Math.round(p.x/48)+"，"+Math.round(p.y/48)}</p><div class="dialog-buttons">${btn("重置箱位","crate-reset","plain-button")}${btn("回到场景","close")}</div>`);
    }
    playSequence(){
      this.playingSequence=true;this.levelState.flags.heard=true;this.levelState.sequence=0;this.levelState.pressed=[];this.sequenceTime=0;this.sequenceIndex=-1;
      this.toast("听记忆钟的乐句 · 看四座钟台依次闪亮");this.save();this.updateHUD();
    }
    hitPad(i){
      if(this.levelState.flags.solved){this.audio.play("pad",i);this.padFlash=i;this.flashTime=.7;return}
      const s=this.levelState;
      if(!s.flags.heard){this.toast("钟阵还没唤醒。先到记忆钟听取乐句。");return}
      this.audio.play("pad",i);this.padFlash=i;this.flashTime=.8;
      if(D.sequence[s.sequence]!==i){s.sequence=0;s.pressed=[];this.audio.play("wrong");this.toast("顺序中断了 · 再从星之钟台开始");}
      else{
        s.sequence++;s.pressed.push(i);this.burst(this.player.x,this.player.y-15,"#ead28f",14);
        if(s.sequence===4){s.flags.solved=true;this.audio.play("open");this.toast("四口钟共同回应 · 庭院封印已解除");}
        else this.toast(`钟阵回应 ${s.sequence} / 4`);
      }
      this.save();this.updateHUD();
    }
    traceBeam(){
      this.beams=[];
      if(!(this.levelIndex===4||(this.levelIndex===1&&this.levelState.flags.plate)))return false;
      let x=480,y=598,dx=1,dy=0,last="emitter";const seen=new Set();
      for(let i=0;i<7;i++){
        let candidates=this.level.objects.filter(o=>["mirror","receiver","observatory"].includes(o.type)&&o.id!==last&&
          (dx?Math.abs(o.y-26-y)<2&&(o.x-x)*dx>1:Math.abs(o.x-x)<2&&(o.y-26-y)*dy>1));
        candidates.sort((a,b)=>Math.hypot(a.x-x,a.y-26-y)-Math.hypot(b.x-x,b.y-26-y));
        const obj=candidates[0],end=obj?[obj.x,obj.y-26]:[dx>0?1400:dx<0?130:x,dy>0?835:dy<0?175:y];
        this.beams.push([[x,y],end]);if(!obj)return false;
        if(obj.type!=="mirror")return true;
        const k=obj.id+":"+dx+":"+dy;if(seen.has(k))return false;seen.add(k);
        const slash=this.levelState.mirrors[obj.id]===0;
        [dx,dy]=slash?[-dy,-dx]:[dy,dx];x=obj.x;y=obj.y-26;last=obj.id;
      }
      return false;
    }
    updateMechanisms(notify=true){
      const s=this.levelState,f=s.flags,was=f.beam;
      if(this.levelIndex===1){const c=s.crate;f.plate=Math.abs(c.x-768)<4&&Math.abs(c.y-720)<4;}
      f.beam=this.traceBeam();
      if(this.levelIndex===1&&!f.visited)f.solved=!!f.beam;
      if(!was&&f.beam&&notify){this.audio.play("open");this.burst(624,406,"#f2d896",40);this.toast(this.levelIndex===1?"光抵达了石壁 · 鸟形接收器已点亮":"白光抵达观测台 · 可以安装镜片");}
      this.updateHUD();
    }
    observe(){
      const s=this.levelState;
      if(!s.flags.beam){this.toast("观测台还没有接到光。先旋转两面回廊镜。");return}
      if(["red","blue"].includes(this.selected)){s.filter=this.selected;this.selected=null;this.toast("镜片安装好了。再调查观测台，记录这次颜色。");this.save();this.updateMechanisms();return}
      if(!s.filter){this.toast("从背包选中一块镜片，再靠近观测台安装。");return}
      if(!s.records.includes(s.filter)){s.records.push(s.filter);this.audio.play("collect");this.burst(624,405,s.filter==="red"?"#edb09a":"#addce7",25);}
      if(s.records.length===2){s.flags.solved=true;this.audio.play("open");this.toast("两种观测记录完成 · 空白档案柜已解锁");}
      else this.toast(`已记录${s.filter==="red"?"暖红":"青蓝"}光 · 换另一块镜片再观测`);
      this.save();this.updateHUD();
    }
    solved(){
      if(this.levelIndex===0)return !!this.levelState.flags.key&&!!this.levelState.flags.letter;
      if(this.levelIndex===5)return this.state.bag.includes("pen")&&this.levelState.anchors.length===3;
      return !!this.levelState.flags.solved;
    }
    stage(){
      const f=this.levelState.flags,s=this.levelState;
      if(this.levelIndex===0){if(f.key)return 4;if(f.revealed)return 4;if(this.state.bag.includes("lens"))return 3;if(this.state.bag.includes("glass")&&this.state.bag.includes("resin"))return 2;if(f.letter)return 1;return 0;}
      if(this.levelIndex===1){if(f.solved)return 3;if(!f.plate)return 0;if(s.mirrors.mirrorA!==0)return 1;return 2;}
      if(this.levelIndex===2)return f.solved?2:f.heard?1:0;
      if(this.levelIndex===3){if(f.solved)return 4;if(f.north)return 4;if(f.south)return 3;if(f.bell)return 2;if(this.state.bag.includes("wedge"))return 1;return 0;}
      if(this.levelIndex===4){if(f.solved)return 4;if(s.records.length===1)return s.records[0]==="red"?3:2;if(f.beam)return 2;if(this.state.bag.includes("red")&&this.state.bag.includes("blue"))return 1;return 0;}
      if(!this.state.bag.includes("pen"))return 0;if(s.anchors.length===3)return 3;if(s.reveals.length===3)return 2;return 1;
    }
    itemClick(id){
      if(!id||!this.active)return;
      const item=D.items.find(o=>o.id===id);
      if(["glass","resin"].includes(id)&&this.state.bag.includes("glass")&&this.state.bag.includes("resin")){
        this.show("道具组合","修复洞察镜片",`<p>用松脂补合透镜的裂口，装进提灯。修好的镜片将让隐藏的记号显形。</p><div class="dialog-buttons">${btn("稍后再做","close","plain-button")}${btn("组合并装上提灯","craft")}</div>`);return;
      }
      if(id==="lens"){this.focus();return}
      if(["red","blue","key","wedge","pen"].includes(id)){
        this.selected=this.selected===id?null:id;this.updateHUD();
        if(this.selected)this.toast(`已选中 ${item.name} · 靠近对应机关按 E 使用`);return;
      }
      this.show("背包物件",item.name,`<p>${item.description}</p><div class="dialog-buttons">${btn("放回背包","close")}</div>`);
    }
    updateHUD(){
      const stage=this.stage(),s=this.levelState,i=this.levelIndex;
      $("region").textContent=`CHAPTER ${["I","II","III","IV","V","VI"][i]} · ${this.level.en}`;
      $("chapter-name").textContent=this.level.title;$("place").textContent=this.level.place;
      $("chapter-progress").textContent=`0${i+1} / 06`;$("memory-count").textContent=`✧ ${s.memories.length} / 3`;
      $("quest-title").textContent=this.level.steps[stage];
      $("quest-detail").textContent=this.detail(stage);
      $("quest-track").innerHTML=this.level.steps.map((_,j)=>`<i class="${j<stage||this.solved()?"done":""}"></i>`).join("");
      const bag=this.state.bag.filter(id=>id!=="letter"),shown=bag.slice(-6);
      const signature=shown.join("|")+this.selected;
      if(this.lastUI!==signature){
        this.lastUI=signature;$("inventory").innerHTML=Array.from({length:6},(_,j)=>{
          const item=D.items.find(o=>o.id===shown[j]);
          return `<button type="button" class="item-slot ${item?"":"empty"} ${this.selected===item?.id?"selected":""}" data-item="${item?.id||""}" aria-label="${item?item.name:"空背包格"}" ${item?"":"disabled"}><span class="slot-key">${j+1}</span><span class="item-symbol">${item?.symbol||"·"}</span><span class="item-label">${item?.name||""}</span></button>`;
        }).join("");
      }
      $("focus").classList.toggle("active",this.focusTime>0);
      $("game-shell").dataset.level=String(i);$("game-shell").dataset.stage=String(stage);$("game-shell").dataset.solved=String(this.solved());
    }
    detail(stage){
      const s=this.levelState;
      if(this.levelIndex===1&&stage===0)return `木箱 → 右侧三格 · 压板${s.flags.plate?"已亮":"未亮"}`;
      if(this.levelIndex===2&&stage===1)return `已回应 ${s.sequence} / 4 · 可以回记忆钟再听一次`;
      if(this.levelIndex===3&&stage===3)return s.flags.bridgeRemaining>0?`桥还会开放 ${Math.ceil(s.flags.bridgeRemaining)} 秒`:"潮水回来了，回南闸重新开放";
      if(this.levelIndex===4&&stage>=2)return `观测记录 ${s.records.length} / 2 · 选中镜片再按 E`;
      if(this.levelIndex===5&&stage>=1)return `文字锚：显现 ${s.reveals.length} / 3 · 解开 ${s.anchors.length} / 3`;
      return this.solved()?"封印已解除 · 前往出口":this.level.hints[stage];
    }
    hint(){
      const s=this.stage();this.show("提灯人的提示",this.level.steps[s],`<p>${this.level.hints[s]}</p><p class="note">尝试不会扣分；潮汐桥可以重复开启，箱位和本章机关可以从暂停菜单复位。</p><div class="dialog-buttons">${btn("再试试看","close")}</div>`);
    }
    map(){
      const list=D.levels.map((l,i)=>btn(`<span class="map-num">0${i+1}</span><span class="map-info"><b>${l.title}</b><small>${chapters[l.philosophy].theme}</small></span><span>${i>this.state.unlocked?"⌑":this.state.levels[i].flags.visited?"✓":"→"}</span>`,`level-${i}`,"plain-button "+(i===this.levelIndex?"current":""),i>this.state.unlocked?"disabled":"")).join("");
      const links=this.level.objects.filter(o=>this.objectActive(o)&&o.type!=="memory").map(o=>btn(o.name,`travel-${o.id}`,"plain-button")).join("");
      this.show("JOURNEY MAP · 旅程地图","沿着问题走下去",`<div class="map-list">${list}</div><p class="note">通过本章石门才会开放下一章。旧章可以回访，已找到的碎片会保留。</p><details><summary>本区域地点 · 点击自动走近</summary><div class="dialog-buttons">${links}</div></details>`);
    }
    journal(tab="memories"){
      const notes=this.state.levels.map((s,i)=>{
        const l=D.levels[i];const m=s.memories.map(j=>`<p>✧ ${l.objects.find(o=>o.type==="memory"&&o.index===j).text}</p>`).join("");
        if(!m&&!s.flags.visited)return "";
        return `<section class="memory-note"><h3>0${i+1} · ${l.title}</h3><small>记忆 ${s.memories.length} / 3</small>${m}${s.flags.visited?`<p class="note">${chapters[i].note}</p>`:""}</section>`;
      }).join("");
      const tools=this.state.bag.map(id=>{const t=D.items.find(o=>o.id===id);return `<section class="memory-note"><h3>${t.symbol} ${t.name}</h3><p>${t.description}</p></section>`}).join("");
      const endings=this.state.endings.map(i=>`<section class="memory-note"><h3>${chapters[5].endings[i].title}</h3><p>${chapters[5].endings[i].text}</p></section>`).join("");
      this.show("FIELD NOTES · 调查手记","带走沿途的微光",`<div class="journal-tabs">${btn("记忆 "+this.state.levels.reduce((n,s)=>n+s.memories.length,0)+"/18","journal-memories","plain-button")}${btn("物件","journal-tools","plain-button")}${btn("结局 "+this.state.endings.length+"/3","journal-endings","plain-button")}</div>${tab==="tools"?tools:tab==="endings"?(endings||"<p>最后一页仍然空白。</p>"):(notes||"<p>沿途的发光菱形是记忆碎片。走近调查，就会留下记录。</p>")}`);
    }
    pause(){
      this.save();this.show("PAUSED · 旅程暂停","灯光会等你回来",`<div class="menu-grid">${btn("继续旅程 →","close")}${btn("操作说明","help","plain-button")}${btn("复位当前机关","reset-puzzle","plain-button")}${btn("返回标题 · 已保存","title","plain-button")}${btn("重新开始整个旅程","reset-confirm","plain-button")}</div><p class="note">位置、道具、机关和记忆都会自动保存。当前游玩 ${Math.floor(this.state.playtime/60)} 分钟。</p>`);
    }
    help(){
      this.show("CONTROLS · 操作说明","让自己走进故事",`<p>用 WASD / 方向键移动，空格冲刺；点击地面会自动寻路。点击物件会走近再交互，或在身边按 E。</p><p>F：提灯洞察，照见隐藏线索。1–6：选背包物件。M：地图，J：手记，H：提示，Esc：暂停。道具要在对应机关身边使用。</p><p>手机：左下摇杆移动，右下按钮交互、洞察和冲刺；也可以点物件。小地图可点击前往。箱子可以身体推，也可以打开推箱面板。</p><p class="note">镜片＋松脂可组合成洞察镜片。时序机关没有扣分。页面切到后台会自动暂停；暂停菜单可复位机关。</p><div class="dialog-buttons">${btn("明白了","close")}</div>`);
    }
    showEndings(){
      this.show("最后一页 · 三重结局","空白等着你的手",`<p>三个文字锚都已解开。过往的句子依然在纸上，最后一行却属于现在。你想怎样继续？</p><div class="ending-choices">${chapters[5].options.map((text,i)=>btn(`${text}${this.state.endings.includes(i)?" ✓":""}`,`ending-${i}`,"plain-button")).join("")}</div>`);
    }
    ending(i){
      if(!this.state.endings.includes(i))this.state.endings.push(i);
      this.levelState.flags.visited=true;const e=chapters[5].endings[i];this.audio.play("open");this.save();
      const total=this.state.levels.reduce((n,s)=>n+s.memories.length,0);
      this.show("旅程完成 · 结局 "+this.state.endings.length+" / 3",e.title,`<div class="ending-rune">✦</div><p>${e.text}</p><p class="note">已带走 ${total} / 18 枚记忆 · 已阅读 ${this.state.endings.length} / 3 种结局。返回手稿可以选择其他结局，回访旧章可以寻找遗漏的记忆。</p><div class="dialog-buttons">${btn("另写一页","other-ending","plain-button")}${btn("回到世界","close")}</div>`);
    }
    action(a){
      if(a==="close"){this.close();return}
      if(a==="next"){this.levelState.flags.visited=true;this.close();this.load(this.levelIndex+1);return}
      if(a==="craft"){
        if(!this.state.bag.includes("glass")||!this.state.bag.includes("resin"))return;
        this.state.bag=this.state.bag.filter(id=>!["glass","resin"].includes(id));this.close();this.gain("lens");this.toast("洞察镜片已装入提灯 · 靠近古树按 F");return;
      }
      if(a.startsWith("push-")){
        const d={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]}[a.slice(5)];
        this.pushCrate(...d);$("push-status").textContent=this.levelState.flags.plate?"压板已点亮 · 火光持续供能":"木箱位置："+this.levelState.crate.x/48+"，"+this.levelState.crate.y/48;return;
      }
      if(a==="crate-reset"){this.levelState.crate={x:624,y:720};this.updateMechanisms();this.save();$("push-status").textContent="木箱已回起点";return}
      if(a.startsWith("level-")){const i=Number(a.slice(6));if(i<=this.state.unlocked){this.close();this.load(i);}return}
      if(a.startsWith("travel-")){const o=this.level.objects.find(o=>o.id===a.slice(7));this.close();if(o){const p=this.objectPosition(o);this.navigate(p.x,p.y,o);}return}
      if(a.startsWith("journal-")){this.journal(a.slice(8));return}
      if(a==="help"){this.help();return}
      if(a==="other-ending"){this.showEndings();return}
      if(a.startsWith("ending-")){this.ending(Number(a.slice(7)));return}
      if(a==="reset-puzzle"){
        const s=this.levelState;s.crate={x:624,y:720};s.mirrors={mirrorA:1,mirrorB:0};s.pressed=[];s.sequence=0;s.flags.bridgeRemaining=0;
        if(this.levelIndex===1&&!s.flags.visited)s.flags.solved=false;
        if(this.levelIndex===2&&!s.flags.visited)s.flags.solved=false;
        this.close();this.load(this.levelIndex);this.toast("机关已复位 · 物件与记忆保留");return;
      }
      if(a==="title"){this.save();this.close();this.started=false;this.hasSave=true;$("title-screen").hidden=false;$("game-shell").classList.add("title-mode");$("start-label").textContent="继续未完的旅程";$("start").focus();this.audio.suspend();return}
      if(a==="reset-confirm"){
        this.show("重开旅程","确定从第一封信重新开始？",`<p>当前旅程的道具、机关、记忆与结局都会清除。</p><div class="dialog-buttons">${btn("保留旅程","close","plain-button")}${btn("确认重开","reset-all")}</div>`);return;
      }
      if(a==="reset-all"){this.close();this.state=blank();this.load(0);this.toast("新旅程已经开始");}
    }
    bind(){
      $("start").addEventListener("click",()=>this.start());
      $("interact").addEventListener("click",()=>this.interact());
      $("focus").addEventListener("click",()=>this.focus());$("dash").addEventListener("click",()=>this.dash());
      $("hint").addEventListener("click",()=>this.hint());$("map").addEventListener("click",()=>this.map());
      $("journal").addEventListener("click",()=>this.journal());$("pause").addEventListener("click",()=>this.pause());
      $("sound").addEventListener("click",async()=>{
        const on=await this.audio.toggle();$("sound").setAttribute("aria-pressed",on);$("sound").setAttribute("aria-label",on?"关闭声音":"开启声音");
        $("sound").querySelector("small").textContent=on?"已开启":"声音";if(on)this.audio.play("collect");
      });
      $("fullscreen").addEventListener("click",async()=>{
        try{if(document.fullscreenElement)await document.exitFullscreen();else if($("game-shell").requestFullscreen)await $("game-shell").requestFullscreen();else this.toast("当前浏览器不支持全屏");}
        catch{this.toast("浏览器没有允许进入全屏");}
      });
      $("inventory").addEventListener("click",e=>{const b=e.target.closest("[data-item]");if(b)this.itemClick(b.dataset.item);});
      $("dialog-close").addEventListener("click",()=>this.close());
      this.dialog.addEventListener("cancel",e=>{e.preventDefault();this.close();});
      this.dialog.addEventListener("click",e=>{const a=e.target.closest("[data-action]")?.dataset.action;if(a)this.action(a);});
      $("world").addEventListener("pointerdown",e=>{
        if(!this.active||e.button!==0)return;const r=$("world").getBoundingClientRect(),p=this.renderer.toWorld(e.clientX-r.left,e.clientY-r.top);
        this.navigate(p.x,p.y);$("world").focus({preventScroll:true});
      });
      $("minimap").addEventListener("pointerdown",e=>{
        if(!this.active)return;const r=$("minimap").getBoundingClientRect();
        this.navigate((e.clientX-r.left)/r.width*1536,(e.clientY-r.top)/r.height*960);
      });
      window.addEventListener("keydown",e=>{
        if(this.dialog.open){return}
        if(!this.started){if(e.key==="Enter"&&e.target.id!=="start"){e.preventDefault();this.start();}return}
        const k=e.key.toLowerCase(),motion=["w","a","s","d","arrowup","arrowleft","arrowdown","arrowright"];
        if(motion.includes(k)){e.preventDefault();this.keys.add(k);this.route=[];this.destination=null;this.target=null;}
        if(e.repeat)return;
        if(k==="escape"){e.preventDefault();this.pause();}
        if(e.target.tagName==="BUTTON"&&(k===" "||k==="enter"))return;
        if(k==="e"){e.preventDefault();this.interact();}
        if(k==="f"){e.preventDefault();this.focus();}
        if(k===" "){e.preventDefault();this.dash();}
        if(k==="m")this.map();if(k==="j")this.journal();if(k==="h")this.hint();
        if(/^[1-6]$/.test(k)){const bag=this.state.bag.filter(id=>id!=="letter").slice(-6);this.itemClick(bag[Number(k)-1]);}
      });
      window.addEventListener("keyup",e=>this.keys.delete(e.key.toLowerCase()));
      window.addEventListener("blur",()=>{this.keys.clear();this.joy={x:0,y:0};this.save();this.audio.suspend();});
      window.addEventListener("focus",()=>{if(!this.paused)this.audio.resume();});
      window.addEventListener("resize",()=>this.renderer.resize());
      document.addEventListener("visibilitychange",()=>{this.keys.clear();this.joy={x:0,y:0};this.save();if(document.hidden)this.audio.suspend();else if(!this.paused)this.audio.resume();});
      window.addEventListener("pagehide",()=>this.save());
      let pointer=null;
      const joy=$("joystick"),knob=$("joystick-knob");
      const move=e=>{
        if(pointer!==e.pointerId||!this.active)return;
        const r=joy.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2,len=Math.hypot(dx,dy),cap=Math.min(28,len);
        this.joy={x:len?dx/len*cap/28:0,y:len?dy/len*cap/28:0};
        knob.style.transform=`translate(${this.joy.x*27}px,${this.joy.y*27}px)`;
        this.route=[];this.destination=null;this.target=null;
      };
      joy.addEventListener("pointerdown",e=>{if(!this.active)return;pointer=e.pointerId;joy.setPointerCapture(pointer);move(e);});
      joy.addEventListener("pointermove",move);
      const end=e=>{if(pointer!==e.pointerId)return;pointer=null;this.joy={x:0,y:0};knob.style.transform=""};
      joy.addEventListener("pointerup",end);joy.addEventListener("pointercancel",end);joy.addEventListener("lostpointercapture",end);
    }
    update(dt){
      if(this.paused)return;
      this.state.playtime+=dt;this.time+=dt;this.dashTime=Math.max(0,this.dashTime-dt);
      this.focusTime=Math.max(0,this.focusTime-dt);this.focusCooldown=Math.max(0,this.focusCooldown-dt);
      this.stamina=Math.min(100,this.stamina+dt*18);this.pushCooldown=Math.max(0,(this.pushCooldown||0)-dt);
      let dx=Number(this.keys.has("d")||this.keys.has("arrowright"))-Number(this.keys.has("a")||this.keys.has("arrowleft"))+this.joy.x;
      let dy=Number(this.keys.has("s")||this.keys.has("arrowdown"))-Number(this.keys.has("w")||this.keys.has("arrowup"))+this.joy.y;
      if(this.dashTime>0){dx=this.player.facing.x;dy=this.player.facing.y;}
      let routeMove=false;
      if(!dx&&!dy&&this.route.length){
        const node=this.route[0],vx=node.x-this.player.x,vy=node.y-this.player.y;
        if(Math.hypot(vx,vy)<7){this.route.shift();}
        else{dx=vx;dy=vy;routeMove=true;}
      }
      const len=Math.hypot(dx,dy);this.moving=false;
      if(len>.04){
        const magnitude=routeMove?1:Math.min(1,len),speed=this.dashTime>0?590:218;
        dx=dx/len;dy=dy/len;this.player.facing={x:dx,y:dy};
        this.moving=this.walk(dx*speed*dt*magnitude,dy*speed*dt*magnitude);
        if(!this.moving&&this.route.length){this.route=[];this.target=null;this.destination=null;}
        if(this.moving){this.audio.play("step");if(Math.random()<dt*16)this.trails.push({x:this.player.x,y:this.player.y+3,life:1});}
      }
      if(this.destination&&!this.route.length){
        const target=this.target;this.target=null;this.destination=null;
        if(target&&dist(this.player,this.objectPosition(target))<103)this.interact(target);
      }
      this.near=this.findNear();this.scan();
      if(this.levelIndex===3){
        const f=this.levelState.flags;
        if(f.bridgeRemaining>0&&!f.north){
          f.bridgeRemaining=Math.max(0,f.bridgeRemaining-dt);
          if(f.bridgeRemaining===0&&this.player.x>728&&this.player.x<950){
            this.player.x=672;this.player.y=648;this.route=[];this.destination=null;this.target=null;this.toast("潮水回来了 · 你已安全回到南闸，可再次开桥");
          }
        }
      }
      if(this.playingSequence){
        this.sequenceTime+=dt;const ix=Math.floor(this.sequenceTime/.85);
        if(ix>=4){this.playingSequence=false;this.padFlash=-1;this.toast("乐句结束 · 去钟台重现刚才的顺序");}
        else if(ix!==this.sequenceIndex){this.sequenceIndex=ix;this.padFlash=D.sequence[ix];this.audio.play("pad",D.sequence[ix]);}
      }else if(this.flashTime>0){this.flashTime-=dt;if(this.flashTime<=0)this.padFlash=-1;}
      for(const s of this.particles){s.life-=dt*.95;s.x+=s.vx*dt;s.y+=s.vy*dt;s.vy+=35*dt;}
      this.particles=this.particles.filter(s=>s.life>0);this.trails.forEach(s=>s.life-=dt*.7);this.trails=this.trails.filter(s=>s.life>0);
      this.saveTimer+=dt;if(this.saveTimer>2){this.saveTimer=0;this.save();}
      if(this.frame%8===0)this.updateHUD();
    }
    loop(now){
      const dt=Math.min(.04,(now-this.lastTime)/1000||.016);this.lastTime=now;this.frame++;
      this.update(dt);
      if(!document.hidden){
        const visualTime=this.reducedMotion?0:this.time+(this.started?0:now/1000);
        this.renderer.draw(this,visualTime,dt);this.updateTargets();
        $("stamina").style.transform=`scaleX(${this.stamina/100})`;
        $("focus").classList.toggle("active",this.focusTime>0);
        const near=this.near;
        $("interact").querySelector("span").textContent=near?(near.type==="gate"?"进门":near.type==="mirror"?"旋转":near.type==="crate"?"推箱":"调查"):"探索";
        $("world-caption").textContent=this.active?(this.selected?`${D.items.find(i=>i.id===this.selected).name}已选中 · ${near?"E 使用 / 调查":"靠近机关使用"}`:near?`${near.name} · E 调查`:""):"";
      }
      requestAnimationFrame(t=>this.loop(t));
    }
  }
  new Adventure();
})();
