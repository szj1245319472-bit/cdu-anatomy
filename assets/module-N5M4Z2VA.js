import{b as w}from"./module-PUHH42X3.js";function L(o,s){let p=s.radius,d=p-s.thickness,l=s.length*.5,a=new o.LatheGeometry([new o.Vector2(d,-l),new o.Vector2(p,-l),new o.Vector2(p,l),new o.Vector2(d,l),new o.Vector2(d,-l)],s.sides);return a.applyQuaternion(new o.Quaternion().setFromUnitVectors(new o.Vector3(0,1,0),new o.Vector3(...s.axis))),a.translate(...s.center),a.computeBoundingBox(),a.computeBoundingSphere(),a}var _=`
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
`;var ae=`
uniform float uFilterOpen, uFilterKind, uFilterRestore;
uniform mat4 uFilterInverse;
uniform vec2 uFilterCutNormal;
bool filterElbowWindow(vec2 p, float tangentY, float side) {
  // Follow the measured CAD bend all the way to its tangent. A rectangular
  // end at y=.375 used to leave a casing band across the outlet elbow.
  vec2 q = vec2(${w.bendRadius.toFixed(7)} - p.x, side * (p.y - tangentY));
  float angle = clamp(atan(q.y, q.x), 0.0, ${w.angle.toFixed(10)});
  vec2 centerline = ${w.bendRadius.toFixed(7)} * vec2(cos(angle), sin(angle));
  // The CAD outside radius is 51 mm; this 52 mm aperture clears its wall.
  return length(q - centerline) < .052;
}
bool filterOutletNeckWindow(vec2 p) {
  // The -45 degree straight neck is a separate part of the same CAD housing.
  // Continue the opening from the elbow tangent into the basket window.
  vec2 elbowEnd = vec2(${(w.bendRadius*(1-Math.cos(w.angle))).toFixed(10)},
    ${(w.outletTangentY-w.bendRadius*Math.sin(w.angle)).toFixed(10)});
  vec2 q = p - elbowEnd;
  float run = dot(q, vec2(.70710678, -.70710678));
  float across = dot(q, vec2(.70710678));
  // The neck is 151 mm long; the last 9 mm overlaps the basket aperture.
  return run > -.002 && run < .160 && abs(across) < .052;
}
bool filterWindow(vec3 p) {
  if (uFilterKind < .5) {
    return p.z > -.252 && p.z < .354 && dot(p.xy, uFilterCutNormal) > .002 && length(p.xy) < .066;
  }
  vec2 q = p.xy - vec2(.01935, .09301);
  float along = dot(q, vec2(.70710678));
  float across = dot(q, vec2(-.70710678, .70710678));
  bool basket = along > -.025 && along < .330 && abs(across) < .079;
  bool run = abs(p.x) < .052 && p.y > -.045 && p.y < .375;
  bool elbows = filterElbowWindow(p.xy, ${w.inletTangentY.toFixed(7)}, 1.0) ||
    filterElbowWindow(p.xy, ${w.outletTangentY.toFixed(7)}, -1.0);
  return p.z > -.002 && (basket || run || elbows || filterOutletNeckWindow(p.xy));
}
void filterClip(vec3 world) {
  if (uFilterOpen < .5) return;
  bool window = filterWindow((uFilterInverse * vec4(world, 1.0)).xyz);
  if (uFilterRestore > .5 ? !window : window) discard;
}
`;function le(o,s){return[316,317,318,319,441].map((p,d)=>{let l=s.children.find(a=>Number(a.userData.sourceNode)===p);if(!l)throw new Error("Installed filter is missing: "+p);return l.updateMatrixWorld(!0),{id:p,index:d,node:l,kind:d===4?1:0,name:d===4?"Y-strainer":"Angle filter "+(d+1),inverse:l.matrixWorld.clone().invert(),sourceMatrix:l.matrixWorld.toArray(),open:{value:0},cutNormal:{value:new o.Vector2(0,-1)},restore:!1,point:a=>new o.Vector3(...a).applyMatrix4(l.matrixWorld)}})}function ce(o,s,p){let d=new o.Group;d.name="Simplified screens at the original CAD filter positions";let l=0,a=0,M=new o.Vector3,$=s.map(t=>{let c;t.node.traverse(F=>{F.isMesh&&!c&&(c=F)});let m=L(o,t.profile),f={...t,screen:!0},y=new o.Mesh(m,p.surface(null,600+t.index,null,"#ffffff",f));y.name=t.name+" simplified perforated screen",y.matrixAutoUpdate=!1,y.matrix.copy(c.matrixWorld);let x=new o.LineSegments(new o.EdgesGeometry(m,35),p.creases(null,null,f));return y.add(x),d.add(y),t.screen={geometry:m,triangles:m.index.count/3,originalTriangles:t.profile.screenTriangles},y});function A(t){a!==t&&(a=t,s.forEach((c,m)=>{c.open.value=a>>m&1}))}return{root:d,setMask:A,select(t,c){l=t,A(c?1<<t:0)},face(t){for(let c of s)!c.open.value||c.kind!==0||(M.copy(t.position).applyMatrix4(c.inverse),c.cutNormal.value.set(M.x,M.y).normalize())},snapshot(){return{selectedFilter:s[l].id,sectionOpen:a!==0,mask:a,screenGeometry:"simplified cylinders with procedural perforations",installedFilters:s.length,screenTriangles:s.map(t=>t.screen.triangles),originalScreenTriangles:s.map(t=>t.screen.originalTriangles),anchorsUnchanged:s.every(t=>t.node.matrixWorld.toArray().every((c,m)=>Math.abs(c-t.sourceMatrix[m])<1e-12))}}}}function ue(o,s,p,d,l=null){let a=new Map,M=[];for(let e of d.children)e.traverse(r=>{r.isMesh&&(M.push(r),a.set(r,Number(e.userData.sourceNode)))});l?.traverse(e=>{e.isMesh&&(M.push(e),a.set(e,-1))});let $=p.map(e=>M.filter(r=>a.get(r)!==e.id)),A=new o.Raycaster,t=new o.Vector3,c=new o.Vector3,m=new o.Vector3,f={visibilityChecks:0,placements:0,lastPlacementMs:0,maxTaskMs:0,pending:!1},y="",x=null,F=0,O=globalThis.requestIdleCallback?e=>globalThis.requestIdleCallback(e,{timeout:200}):e=>setTimeout(e,0),Y=globalThis.cancelIdleCallback?e=>globalThis.cancelIdleCallback(e):e=>clearTimeout(e);function X(){F++,x!==null&&Y(x),x=null,f.pending=!1}function T(e,r,h,u){t.setFromMatrixColumn(r.matrixWorld,2).normalize(),m.copy(e).addScaledVector(t,10),A.set(m,c.copy(t).negate()),A.far=9.997,f.visibilityChecks++;let g=A.intersectObjects($[h],!1)[0];return!g||u.includes(a.get(g.object))}let b=document.createElement("div");b.className="circuit-labels filter-labels",b.hidden=!0;let V=document.createElementNS("http://www.w3.org/2000/svg","svg");b.append(V);let H=["Inlet","Screen","Outlet"].map(e=>{let r=document.createElementNS(V.namespaceURI,"path"),h=document.createElementNS(V.namespaceURI,"circle"),u=document.createElement("span");return h.setAttribute("r","2.4"),u.className="circuit-label filter-label",u.textContent=e,V.append(r,h),b.append(u),{name:e,line:r,dot:h,label:u}});s.append(b);function K(e,r,h,u,g=!1){if(!h||g){b.hidden=!0,y="",X();return}let n=s.clientWidth,i=s.clientHeight,v=[r,u,n,i,...e.matrixWorld.elements,...e.projectionMatrix.elements].join(",");if(v===y)return;X(),b.hidden=!0,y=v;let C=performance.now(),k=F,S=P(e.clone(),r,u,n,i);f.pending=!0;function I(){if(k!==F)return;x=null;let E=performance.now(),q=S.next();if(f.maxTaskMs=Math.max(f.maxTaskMs,performance.now()-E),!q.done){x=O(I);return}Q(q.value,r,n,i),b.hidden=!1,f.pending=!1,f.placements++,f.lastPlacementMs=performance.now()-C}x=O(I)}function*P(e,r,h,u,g){let n=p[r];V.setAttribute("viewBox",`0 0 ${u} ${g}`);let i=n.kind===0?[[0,0,-.325],[n.cutNormal.value.x*.037,n.cutNormal.value.y*.037,-.02],[0,-.18,.202]]:[[.0785,-.08,0],[.156,.23,.054],[.0785,.47,0]],v=n.kind===0?[[n.id,[320,322,323,324][r],340],[n.id],[n.id,[321,325,326,327][r],332+r,328]]:[[441,437,439,440],[441],[441,438,436]],C=e.position.clone().applyMatrix4(n.inverse),k=n.kind===0?!0:C.z>.03,S=n.kind===0?[[0,0,-.27],[0,0,.27]]:[[.02,.093,0],[.295,.367,0]],I=n.point(S[0]).project(e),E=n.point(S[1]).project(e),q=Math.hypot((I.x-E.x)*u/2,(I.y-E.y)*g/2)>105,U=[];for(let[N,D]of H.entries()){let Z=N===1&&n.kind===0?[-.02,.12,-.16,.22,-.23].map(B=>[i[1][0],i[1][1],B]):[i[N]],W;if(N!==1||h&&k&&q)for(let B of Z){let j=n.point(B),R=j.clone().project(e);if(Math.abs(R.x)>.94||Math.abs(R.y)>.94)continue;let J=T(j,e,r,v[N]);if(yield,J){W=R;break}}let z=!W;D.label.hidden=z,D.dot.setAttribute("visibility",z?"hidden":"visible"),D.line.removeAttribute("d"),z||U.push({...D,x:(W.x+1)*u/2,y:(1-W.y)*g/2,i:N})}return U}function Q(e,r,h,u){e.sort((n,i)=>n.y-i.y);let g=8;for(let n=0;n<e.length;n++){let i=e[n],v=Math.min(u-(e.length-n)*24,Math.max(g+25,i.y)),C=r===4||r<2,k=C?Math.min(h-64,i.x+54):Math.max(8,i.x-104),S=C?k-6:k+48;i.label.style.left=k+"px",i.label.style.top=v-8+"px",i.line.setAttribute("d",`M${i.x},${i.y} L${S+(i.x-S)*.25},${v} H${S}`),i.dot.setAttribute("cx",i.x),i.dot.setAttribute("cy",i.y),g=v}}return{update:K,stats:f}}export{_ as a,ae as b,le as c,ce as d,ue as e};
