import { operatingPoint } from './thermal-model.mjs';

export const channelCount = 8;
export const sectionSurfaceOffset = .0022;
export const sectionProfile = `
float windowDistance(vec2 p, vec3 window) {
  vec2 q = abs(p) - window.xy + window.z;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - window.z;
}
float sideCut(float halfWidth, float inset, float opening) {
  return mix(halfWidth + .006, halfWidth - inset, opening);
}
float hotChannel(float row) {
  return mod(row, 2.0); // Rows count upward from the cold bottom channel.
}`;

export function describeInstalledCores(T,assembly){
  return [396,398,400].map((id,index)=>{
    const node=assembly.children.find(n=>Number(n.userData.sourceNode)===id);
    if(!node)throw Error('Source exchanger missing: '+id);
    node.updateMatrixWorld(true);
    const box=new T.Box3().setFromObject(node),center=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3());
    // Open one rectangular recess on each outside pack, facing out from
    // the bank. The planes are parallel to the installed long side walls.
    const side = 1 - index;
    const windowHalf = new T.Vector2(size.z * .5 - .059, size.y * .5 - .063);
    const inset = .043;
    const corner = .012;
    const volumeBox = new T.Box3(
      new T.Vector3(box.min.x + .004, center.y - windowHalf.y, center.z - windowHalf.x),
      new T.Vector3(box.max.x - .004, center.y + windowHalf.y, center.z + windowHalf.x)
    );
    return { id, node, box, center, size, windowHalf, side, inset, corner, volumeBox, sourceMatrix: node.matrixWorld.toArray() };
  });
}

export function createVolumeField(T,cores){
  const root=new T.Group();root.name='Analytic temperature fields in installed exchangers';
  const sectionCount = cores.filter(core => core.side !== 0).length;
  let point=operatingPoint(),time=0,lesson=2,enabled=true,strength=1,heatMix=1,heatTarget=1;
  const field={root,instances:cores,get thermal(){return point;},get time(){return time;},get strength(){return strength;},get heatMix(){return heatMix;},get settling(){return Math.abs(heatMix-heatTarget)>.0001;},
    update(clock,step=lesson,show=enabled,amount=1,dt=1/60,instant=false){
      time=clock;lesson=step;enabled=show;strength=amount;root.visible=show&&amount>.0001;
      const target=step===2&&Math.abs(point.heat)>.001?1:0;heatTarget=target;
      heatMix=instant?target:heatMix+(target-heatMix)*(1-Math.exp(-dt/.15));if(Math.abs(heatMix-target)<.0002)heatMix=target;
    },
    setHotIn(value){point=operatingPoint({hotIn:value});if(Math.abs(point.heat)<.001)heatMix=0;else if(lesson===2)heatMix=1;},
    snapshot() {
      const exposed = enabled && strength > .0001;
      return {
        time, lesson, enabled: exposed, effect: 'longitudinal-counterflow-section',
        pointAndLinePrimitives: 0, standaloneEffectMeshes: 0, installedExchangers: cores.length,
        sectionedExchangers: sectionCount, channelsPerExchanger: channelCount, passes: 2,
        heatPerExchanger: point.heat,
        heatFieldsVisible: exposed && lesson === 2 && Math.abs(point.heat) > .001 ? sectionCount * (channelCount - 2) : 0,
        hotIn: point.hotIn, hotOut: point.hotOut, coolIn: point.coolIn, coolOut: point.coolOut,
        anchors: cores.map(c => ({
          id: c.id, side: c.side, min: c.box.min.toArray(), max: c.box.max.toArray(),
          volumeMin: c.volumeBox.min.toArray(), volumeMax: c.volumeBox.max.toArray(), axialEnds: c.axialEnds.toArray(),
          sourceMatrixUnchanged: c.node.matrixWorld.toArray().every((v, n) => Math.abs(v - c.sourceMatrix[n]) < 1e-12)
        }))
      };
    }
  };
  return field;
}
