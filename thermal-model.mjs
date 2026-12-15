export const PLATE={width:.324,height:.742,portX:.1,portY:.2985,portRadius:.0345,thickness:.0018,count:9};
export const LANES=[-.108,-.054,0,.054,.108];
export const clamp01=x=>Math.max(0,Math.min(1,x));
export const gapAt=spread=>.028+.054*clamp01(spread);
export const plateZ=(i,spread)=>(i-(PLATE.count-1)/2)*gapAt(spread);
export const channelZ=(i,spread)=>(i-(PLATE.count-2)/2)*gapAt(spread);
export const circuitOf=i=>i%2===0?'hot':'cool';
export function operatingPoint({hotIn=48,coolIn=22,massFlow=3,cp=4.18,UA=18}={}){
  if(![hotIn,coolIn,massFlow,cp,UA].every(Number.isFinite)||massFlow<=0||cp<=0||UA<0)throw new RangeError('Invalid operating-point input');
  const capacity=massFlow*cp,NTU=UA/capacity,effectiveness=NTU/(1+NTU),heat=effectiveness*capacity*(hotIn-coolIn);
  return {hotIn,coolIn,hotOut:hotIn-heat/capacity,coolOut:coolIn+heat/capacity,heat,capacity,NTU,effectiveness,massFlow,cp,UA};
}
export function temperatureAt(circuit,y,model){
  const f=clamp01((y+PLATE.portY)/(2*PLATE.portY));
  return circuit==='hot'?model.hotOut+(model.hotIn-model.hotOut)*f:model.coolIn+(model.coolOut-model.coolIn)*f;
}
const q=(a,b,c,t)=>(1-t)*(1-t)*a+2*(1-t)*t*b+t*t*c;
export function routeXY(t,lane,circuit){
  t=clamp01(t);const port=circuit==='hot'?-PLATE.portX:PLATE.portX,sign=circuit==='hot'?1:-1;
  if(t<.18){const a=t/.18;return [q(port,port,lane,a),sign*q(PLATE.portY,.225,.21,a)];}
  if(t>.82){const a=(t-.82)/.18;return [q(lane,port,port,a),sign*q(-.21,-.225,-PLATE.portY,a)];}
  return [lane,sign*(.21-(t-.18)/.64*.42)];
}
export function passagePolygon(circuit){const x=circuit==='hot'?-PLATE.portX:PLATE.portX;return [[-.14,-.23],[-.14,.23],[x-.03,.3145],[x+.03,.3145],[.14,.23],[.14,-.23],[x+.03,-.3145],[x-.03,-.3145]];}
export function inPolygon(point,polygon){let inside=false;for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){const a=polygon[i],b=polygon[j];if(((a[1]>point[1])!==(b[1]>point[1]))&&(point[0]<(b[0]-a[0])*(point[1]-a[1])/(b[1]-a[1])+a[0]))inside=!inside;}return inside;}
