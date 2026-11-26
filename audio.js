/* Small, locally synthesized soundscape. No files or network access are needed. */
class GameAudio {
  constructor(){this.enabled=false;this.ctx=null;this.ambient=null;this.timer=null;this.stepTime=0;}
  async unlock(){
    try{
      if(!this.ctx){this.ctx=new (window.AudioContext||window.webkitAudioContext)();this.master=this.ctx.createGain();this.master.gain.value=.23;this.master.connect(this.ctx.destination);}
      if(this.ctx.state==="suspended")await this.ctx.resume();
      return true;
    }catch{return false}
  }
  async toggle(){
    if(!this.enabled){if(!await this.unlock())return false;this.enabled=true;this.startAmbient();}
    else{this.enabled=false;this.stopAmbient();}
    return this.enabled;
  }
  tone(freq,duration=.18,type="sine",volume=.14,delay=0){
    if(!this.enabled||!this.ctx||this.ctx.state!=="running")return;
    const t=this.ctx.currentTime+delay,o=this.ctx.createOscillator(),gain=this.ctx.createGain();
    o.type=type;o.frequency.value=freq;gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(volume,t+.014);gain.gain.exponentialRampToValueAtTime(.001,t+duration);
    o.connect(gain);gain.connect(this.master);o.start(t);o.stop(t+duration+.02);
    o.onended=()=>{o.disconnect();gain.disconnect();};
  }
  play(name,index=0){
    if(name==="collect"){this.tone(587,.2);this.tone(880,.3,"sine",.13,.09);}
    if(name==="open"){[392,494,587,784].forEach((f,i)=>this.tone(f,.4,"sine",.15,i*.1));}
    if(name==="mirror"){this.tone(350,.07,"triangle",.08);this.tone(740,.16,"sine",.1,.06);}
    if(name==="push")this.tone(92,.1,"triangle",.14);
    if(name==="wrong"){this.tone(196,.2,"triangle",.08);this.tone(185,.3,"triangle",.08,.1);}
    if(name==="focus"){this.tone(220,.6,"sine",.08);this.tone(660,.9,"sine",.05,.12);}
    if(name==="pad")this.tone([392,494,587,740][index],.5,"sine",.23);
    if(name==="step"&&performance.now()-this.stepTime>260){this.tone(70+Math.random()*30,.045,"triangle",.045);this.stepTime=performance.now();}
  }
  startAmbient(){
    if(this.timer||!this.enabled)return;
    this.timer=setInterval(()=>{
      if(document.hidden)return;
      this.tone(98,5,"sine",.035);this.tone(146.83,4.8,"sine",.023,.18);
      if(Math.random()>.35)this.tone([293.66,392,440][Math.floor(Math.random()*3)],2.6,"sine",.026,.8);
    },4200);
    this.tone(98,4,"sine",.035);
  }
  stopAmbient(){clearInterval(this.timer);this.timer=null;}
  suspend(){this.stopAmbient();if(this.ctx?.state==="running")this.ctx.suspend().catch(()=>{});}
  resume(){if(this.enabled){this.unlock().then(()=>this.startAmbient());}}
}
