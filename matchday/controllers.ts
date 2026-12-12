// Normalise the unassigned Sony HID layout before the lobby and the match read inputs.
type PadInput=Pick<Gamepad,'index'|'id'|'axes'|'buttons'|'mapping'>;
const released:GamepadButton={pressed:false,touched:false,value:0};
export function readController(pad:Gamepad|null):PadInput|null{
  if(!pad)return null;
  if(pad.mapping==='standard'||!/dualsense|054c|wireless controller/i.test(pad.id)||/xbox/i.test(pad.id))return pad;
  const at=(i:number)=>pad.buttons[i]??released;
  // Raw HID face buttons are Square, Cross, Circle, Triangle.
  const buttons=[1,2,0,3,4,5,6,7,8,9,10,11].map(at);
  const hat=pad.axes[9];
  const octant=hat===undefined||hat< -1.01||hat>1.01?-1:Math.round((hat+1)*3.5);
  const dirs=[[7,0,1],[3,4,5],[5,6,7],[1,2,3]];
  dirs.forEach((values,i)=>{
    if(hat===undefined){buttons.push(pad.buttons.length>=18?at(14+i):released);return}
    const down=values.includes(octant);buttons.push({pressed:down,touched:down,value:down?1:0});
  });
  return {index:pad.index,id:pad.id,mapping:pad.mapping,axes:[pad.axes[0]??0,pad.axes[1]??0,pad.axes[2]??0,pad.axes[5]??pad.axes[3]??0],buttons};
}
