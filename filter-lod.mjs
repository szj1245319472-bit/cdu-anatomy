import data from './filter-lod.json' with { type: 'json' };

// Keep all casing, cap, fitting and seal triangles exactly as supplied. Only
// the connected internal screen solid is removed, using build-time CAD runs.
export function prepareFilterGeometry(T, filters) {
  for (const filter of filters) {
    const profile = data.profiles[filter.id];
    let mesh;
    filter.node.traverse(object => { if (object.isMesh && !mesh) mesh=object; });
    const original = mesh.geometry, position = original.attributes.position;
    if (position.count !== profile.sourceVertices || original.index.count !== profile.sourceTriangles*3) {
      throw new Error('Rebuild the filter LOD for the current CAD: '+filter.id);
    }
    const oldToNew = new Int32Array(position.count).fill(-1), vertices = [], indices = [];
    let run = 0;
    for (let i=0;i<original.index.count;) {
      if (run<profile.screenRuns.length && i===profile.screenRuns[run][0]) {
        i+=profile.screenRuns[run++][1];continue;
      }
      const old = original.index.getX(i++);
      if (oldToNew[old]===-1) { oldToNew[old]=vertices.length;vertices.push(old); }
      indices.push(oldToNew[old]);
    }
    const housing = new T.BufferGeometry();
    for (const [name,attribute] of Object.entries(original.attributes)) {
      if (attribute.isInterleavedBufferAttribute) throw new Error('Unexpected interleaved filter CAD');
      const values = new attribute.array.constructor(vertices.length*attribute.itemSize);
      vertices.forEach((old,n) => {
        for (let j=0;j<attribute.itemSize;j++) values[n*attribute.itemSize+j]=attribute.array[old*attribute.itemSize+j];
      });
      housing.setAttribute(name,new T.BufferAttribute(values,attribute.itemSize,attribute.normalized));
    }
    housing.setIndex(indices);
    housing.computeBoundingBox();housing.computeBoundingSphere();
    housing.name = 'Source CAD housing with internal screen replaced by LOD';
    mesh.geometry = housing;
    original.dispose();
    filter.profile = profile;
    filter.housingTriangles = indices.length/3;
  }
}

export function createSimplifiedScreen(T, profile) {
  const r=profile.radius, inner=r-profile.thickness, h=profile.length*.5;
  const geometry = new T.LatheGeometry([
    new T.Vector2(inner,-h),new T.Vector2(r,-h),new T.Vector2(r,h),new T.Vector2(inner,h),new T.Vector2(inner,-h)
  ],profile.sides);
  geometry.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(...profile.axis)));
  geometry.translate(...profile.center);
  geometry.computeBoundingBox();geometry.computeBoundingSphere();
  return geometry;
}

// A world-space perforation pattern replaces individually tessellated holes.
// At small projected sizes it resolves to a quiet average tone, avoiding moire.
export const filterScreenShader = `
uniform float uFilterScreen;
uniform vec3 uScreenCenter,uScreenAxis,uScreenU,uScreenV;
uniform vec2 uScreenDimensions,uScreenCells;
float screenInk(vec3 world) {
  if (uFilterScreen < .5) return 1.0;
  vec3 q=(uFilterInverse*vec4(world,1.0)).xyz-uScreenCenter;
  float along=dot(q,uScreenAxis);
  vec2 uv=vec2(atan(dot(q,uScreenV),dot(q,uScreenU))/6.28318530718*uScreenCells.x,
    (along/uScreenDimensions.y+.5)*uScreenCells.y);
  uv.x+=mod(floor(uv.y),2.0)*.5;
  float footprint=max(length(dFdx(uv)),length(dFdy(uv)));
  float detail=1.0-smoothstep(.34,.9,footprint);
  float endMargin=uScreenDimensions.y*.5-abs(along);
  float rowHeight=uScreenDimensions.y/uScreenCells.y;
  if (endMargin < rowHeight*.65) return 1.0;
  float hole=length(fract(uv)-.5);
  float aa=clamp(fwidth(hole),.005,.14);
  if (detail>.94 && hole<.285) discard;
  float rim=1.0-smoothstep(aa,aa*2.0,abs(hole-.285));
  float pattern=mix(.79,1.0,smoothstep(.285-aa,.285+aa,hole));
  return mix(.94,pattern-rim*.045,detail);
}
`;
