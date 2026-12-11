// Short, locally synthesized sounds also work in the single-file offline edition.
export class StadiumAudio {
  private ctx?:AudioContext;
  private noise?:AudioBuffer;
  private crowd?:GainNode;
  unlock(){
    try{
      const Audio=window.AudioContext||(window as Window & {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
      if(!Audio)return;
      if(!this.ctx){
        const ctx=this.ctx=new Audio();
        this.noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
        const values=this.noise.getChannelData(0);
        for(let i=0;i<values.length;i++)values[i]=Math.random()*2-1;
        const bed=ctx.createBufferSource();bed.buffer=this.noise;bed.loop=true;
        const filter=ctx.createBiquadFilter();filter.type='bandpass';filter.frequency.value=460;filter.Q.value=.7;
        const crowd=this.crowd=ctx.createGain();crowd.gain.value=0;
        bed.connect(filter).connect(crowd).connect(ctx.destination);bed.start();
      }
      void this.ctx.resume().catch(()=>{});
    }catch{/* Audio is optional on devices without Web Audio output. */}
  }
  ambience(level:number){
    if(this.ctx&&this.crowd)this.crowd.gain.setTargetAtTime(level,this.ctx.currentTime,.14);
  }
  play(kind:'touch'|'pass'|'shot'|'slide'){
    const c=this.ctx;if(!c||c.state!=='running'||!this.noise)return;
    const t=c.currentTime,slide=kind==='slide',shot=kind==='shot',touch=kind==='touch';
    const length=slide?.25:shot?.16:touch?.065:.10;
    const gain=c.createGain();gain.gain.setValueAtTime(slide?.15:shot?.42:touch?.12:.25,t);
    gain.gain.exponentialRampToValueAtTime(.001,t+length);gain.connect(c.destination);
    if(!slide){
      const thud=c.createOscillator();thud.frequency.setValueAtTime(shot?155:touch?105:132,t);
      thud.frequency.exponentialRampToValueAtTime(46,t+length);thud.connect(gain);thud.start(t);thud.stop(t+length);
    }
    const rub=c.createBufferSource(),filter=c.createBiquadFilter();rub.buffer=this.noise;filter.type='lowpass';
    filter.frequency.value=slide?2100:shot?1200:700;rub.connect(filter).connect(gain);
    rub.start(t,Math.random());rub.stop(t+length);
  }
}
