const keys = {
  u:"KEY_UPARROW",d:"KEY_DOWNARROW",l:"KEY_LEFTARROW",r:"KEY_RIGHTARROW",
  a:"KEY_STRAFE_L",s:"KEY_STRAFE_R",f:"KEY_FIRE",o:"KEY_USE",y:"KEY_SHIFT",
  m:"KEY_ESCAPE",e:"KEY_ENTER"
};
export class Engine {
  static async create(wasm) {
    const state = new Engine();
    state.x = (await WebAssembly.instantiate(wasm,{
      loading:{
        onGameInit(w,h) {
          if(w !== 640 || h !== 400) throw new Error("unexpected frame format");
        }, readWads(){}, wadSizes(){}
      },
      ui:{drawFrame(p){state.ptr=p;}},
      runtimeControl:{timeInMilliseconds(){return BigInt(++state.clock);}},
      console:{onErrorMessage(p,l){console.warn(new TextDecoder().decode(
        new Uint8Array(state.x.memory.buffer,p,l)));},onInfoMessage(){}},
      gameSaving:{sizeOfSaveGame(){return 0;},readSaveGame(){return 0;},writeSaveGame(){return 0;}}
    })).exports;
    state.x.initGame();
    return state;
  }
  clock=0;
  ptr=0;
  held=new Set();
  advance(next,elapsed) {
    for(const key of this.held) if(!next.has(key)) this.x.reportKeyUp(this.x[keys[key]].value);
    for(const key of next) if(!this.held.has(key)) this.x.reportKeyDown(this.x[keys[key]].value);
    this.held=next;
    this.clock+=Math.max(30,Math.min(100,elapsed));
    this.x.tickGame();
    const src=new Uint8Array(this.x.memory.buffer,this.ptr,640*400*4);
    const rgb=new Uint8Array(320*200*3);
    for(let y=0,p=0;y<200;y++) for(let x=0,q=y*5120;x<320;x++,q+=8) {
      rgb[p++]=src[q+2]; rgb[p++]=src[q+1]; rgb[p++]=src[q];
    }
    return rgb;
  }
}
