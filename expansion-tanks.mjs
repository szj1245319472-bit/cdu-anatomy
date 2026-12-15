import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Capacities identify the vessels in the supplied image. Dimensions and
// fittings are exterior reference reconstructions, not rated CAD equipment.
export const expansionTankSpecs = [
  {key:'small',name:'Upper expansion tank',capacity:'2 gal',kind:'vertical',center:[.61,1.88,.544],radius:.075,height:.36,head:.06,standDrop:.025,footRadius:.0525,trayRadius:.085,
    location:'Upper side bay',text:'The small vertical vessel rests on a bottom support ring and an L-shaped tray beside the high-voltage enclosures. Its underside has no external pipe connection.'},
  {key:'large',name:'Lower expansion tank',capacity:'13 gal',kind:'vertical',center:[.61,.78,.474],radius:.14,height:.68,head:.11,standDrop:.005,footRadius:.074,trayRadius:.080,
    location:'Lower side bay',text:'The larger vertical vessel is carried by its bottom support ring and a braced tray. The base is a mechanical support, with no external pipe connection underneath.'},
  {key:'reservoir',name:'Horizontal expansion tank / reservoir',capacity:'5 gal',kind:'horizontal',axis:[1,0,0],center:[-.355,.920,-.010],radius:.110,length:.720,head:.080,mouthRatio:.55,
    location:'Above the pumps',text:'The 5 gal reservoir is a horizontal cylindrical vessel above the pumps, behind the controls enclosure. The dished head, bolted end flange and short elbow follow the supplied photographs.'}
];

export function createExpansionTanks(T,appearance) {
  const root=new T.Group();root.name='Expansion vessels reconstructed from the supplied reference';
  const tanks=expansionTankSpecs.map((spec,index)=>{
    const parts=[],features=[],detailBounds=[],supports=[];
    function add(name,geometry,position=[0,0,0],rotation=null) {
      if(rotation)geometry.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(...rotation)));
      geometry.translate(...position);
      geometry.computeBoundingBox();detailBounds.push({name,box:geometry.boundingBox.clone().translate(new T.Vector3(...spec.center))});
      const simple=geometry.index?geometry.toNonIndexed():geometry;
      // All geometries use only position and normal; merging keeps the CAD
      // assembly to three extra surfaces and three crease layers.
      for(const name of Object.keys(simple.attributes))if(!['position','normal'].includes(name))simple.deleteAttribute(name);
      parts.push(simple);features.push(name);
      if(simple!==geometry)geometry.dispose();
    }
    const cylinder=(name,r,h,p,sides=32,axis=null)=>add(name,new T.CylinderGeometry(r,r,h,sides),p,axis);
    const box=(name,size,p)=>add(name,new T.BoxGeometry(...size),p);
    const ring=(name,r,t,p,axis=null)=>{const g=new T.TorusGeometry(r,t,6,48);g.rotateX(Math.PI*.5);add(name,g,p,axis);};
    function web(name,x,front,back,top,drop,thickness=.004) {
      const shape=new T.Shape();shape.moveTo(front,top);shape.lineTo(back,top);shape.lineTo(back,top-drop);shape.closePath();
      const geometry=new T.ExtrudeGeometry(shape,{depth:thickness,steps:1,bevelEnabled:false});
      geometry.rotateY(-Math.PI*.5);geometry.translate(x+thickness*.5,0,0);add(name,geometry);
    }
    function bolt(name,p,axis=[0,0,1],r=.0045) {
      cylinder(name+' washer',r*1.45,.0015,p,16,axis);
      const head=new T.Vector3(...p).addScaledVector(new T.Vector3(...axis),.0024);
      cylinder(name+' hex head',r,.004,head.toArray(),6,axis);
    }
    function port(name,base,axis,r=.012,length=.026) {
      const a=new T.Vector3(...axis),p=new T.Vector3(...base);
      cylinder(name+' weld boss',r*1.5,.008,p.toArray(),32,axis);
      cylinder(name+' union',r*1.35,.012,p.clone().addScaledVector(a,.010).toArray(),6,axis);
      cylinder(name+' neck',r,length,p.clone().addScaledVector(a,.012+length*.5).toArray(),32,axis);
      const cap=p.clone().addScaledVector(a,.012+length);
      cylinder(name+' blind cap',r*1.2,.010,cap.toArray(),24,axis);
      cylinder(name+' cap rim',r*1.28,.002,cap.clone().addScaledVector(a,.003).toArray(),32,axis);
    }
    if(spec.kind==='vertical') {
      const {radius:r,height:h,head}=spec,barrel=h*.5-head,profile=[];
      const mountingFace=.6240129-spec.center[2],plateFront=mountingFace-.002;
      for(let i=0;i<=10;i++){const a=i*Math.PI/20;profile.push(new T.Vector2(r*Math.sin(a),-barrel-head*Math.cos(a)));}
      profile.push(new T.Vector2(r,barrel));
      for(let i=1;i<=10;i++){const a=i*Math.PI/20;profile.push(new T.Vector2(r*Math.cos(a),barrel+head*Math.sin(a)));}
      add('Continuous shell with elliptical heads',new T.LatheGeometry(profile,48));
      ring('Circumferential shell weld',r+.0006,.0011,[0,0,0]);
      for(const [i,y] of [-barrel*.62,barrel*.62].entries()) {
        const g=new T.LatheGeometry([new T.Vector2(r+.001,y-.009),new T.Vector2(r+.004,y-.009),new T.Vector2(r+.004,y+.009),new T.Vector2(r+.001,y+.009),new T.Vector2(r+.001,y-.009)],48);
        add('Retaining band '+(i+1),g);
        const gap=plateFront-r-.004;
        if(gap>.0005)box('Mounting spacer '+(i+1),[r*.95,.023,gap],[0,y,r+.004+gap*.5]);
        for(const side of [-1,1])bolt('Band '+(i+1)+' fixing '+side,[side*r*.43,y,plateFront],[0,0,-1]);
      }
      // Land on the front of the original rear crossmembers, rather than
      // embedding a generic mounting plate inside the frame tubes.
      const trayTop=-h*.5-spec.standDrop,trayThickness=spec.key==='small'?.004:.006;
      const trayRadius=spec.trayRadius,footRadius=spec.footRadius;
      const contact=-h*.5+head*(1-Math.sqrt(1-(footRadius/r)**2));
      const skirt=new T.LatheGeometry([
        new T.Vector2(footRadius-.003,trayTop),new T.Vector2(footRadius,trayTop),
        new T.Vector2(footRadius,contact),new T.Vector2(footRadius-.003,contact),new T.Vector2(footRadius-.003,trayTop)
      ],48);
      add('Bottom load-bearing support skirt',skirt);
      ring('Support skirt contact seam',footRadius,.001,[0,contact,0]);
      const trayShape=new T.Shape();trayShape.moveTo(-trayRadius,0);
      trayShape.absarc(0,0,trayRadius,Math.PI,Math.PI*2,false);
      trayShape.lineTo(trayRadius,mountingFace);trayShape.lineTo(-trayRadius,mountingFace);trayShape.closePath();
      const tray=new T.ExtrudeGeometry(trayShape,{depth:trayThickness,steps:1,bevelEnabled:false,curveSegments:12});
      tray.rotateX(Math.PI*.5);tray.translate(0,trayTop,0);add('Bottom bearing tray',tray);
      const upper=barrel*.62+.035;
      box('Rear mounting plate',[trayRadius*2,upper-trayTop+trayThickness,.002],[0,(upper+trayTop-trayThickness)*.5,mountingFace-.001]);
      for(const side of [-1,1]) {
        web('Tray triangular support web',side*trayRadius*.84,.018,mountingFace-.002,trayTop-trayThickness,spec.key==='small'?.038:.045);
        bolt('Tray support fixing',[side*trayRadius*.72,trayTop+.001,mountingFace*.32],[0,1,0],.0035);
      }
      // The tray is bounded by a circular front and a rectangular rear arm.
      // These conservative envelopes are used by the offline CAD checks.
      supports.push({name:'Support skirt',shape:'cylinder',center:[spec.center[0],spec.center[1]+(trayTop+contact)*.5,spec.center[2]],radius:footRadius,height:contact-trayTop});
      supports.push({name:'Tray circular front',shape:'cylinder',center:[spec.center[0],spec.center[1]+trayTop-trayThickness*.5,spec.center[2]],radius:trayRadius,height:trayThickness});
      supports.push({name:'Tray rear arm',shape:'box',center:[spec.center[0],spec.center[1]+trayTop-trayThickness*.5,spec.center[2]+mountingFace*.5],size:[trayRadius*2,trayThickness,mountingFace]});
      if(spec.key==='small')port('Upper service fitting',[0,h*.5-.001,0],[0,1,0],.0075,.020);
      else {
        const x=r*.75,y=head*Math.sqrt(1-.75**2);
        const axis=new T.Vector3(x/(r*r),y/(head*head),0).normalize();
        port('Upper service fitting',[x,barrel+y,0],axis.toArray(),.011,.020);
      }
      // Nameplate is a formed patch on the outward side of the installed
      // vessel, with its fasteners placed on the same cylindrical surface.
      const patch=new T.CylinderGeometry(r+.0018,r+.0018,.041,10,1,true,Math.PI*.35,Math.PI*.30);
      add('Curved inspection nameplate',patch,[0,barrel*.16,0]);
      for(const a of [Math.PI*.38,Math.PI*.62])for(const y of [barrel*.16-.016,barrel*.16+.016]) {
        const radial=[Math.sin(a),0,Math.cos(a)];
        bolt('Nameplate fixing',radial.map((v,i)=>v*(r+.002)+(i===1?y:0)),radial,.0022);
      }
    } else {
      const r=spec.radius,half=spec.length*.5,barrel=half-spec.head,mouth=r*spec.mouthRatio;
      const theta=Math.acos(spec.mouthRatio),ellipticalDepth=spec.head/Math.sin(theta),profile=[];
      for(let i=0;i<=10;i++){const a=i*Math.PI/20;profile.push(new T.Vector2(r*Math.sin(a),-barrel-spec.head*Math.cos(a)));}
      profile.push(new T.Vector2(r,barrel));
      for(let i=1;i<=10;i++){const a=theta*i/10;profile.push(new T.Vector2(r*Math.cos(a),barrel+ellipticalDepth*Math.sin(a)));}
      profile.push(new T.Vector2(0,half));
      add('Horizontal cylindrical shell with dished heads',new T.LatheGeometry(profile,48),[0,0,0],[1,0,0]);
      for(const x of [-barrel,0,barrel])ring('Circumferential barrel weld',r+.0006,.001,[x,0,0],[1,0,0]);
      const railTop=.772376535-spec.center[1],footTop=railTop+.005,bandRadius=r+.004;
      for(const [i,x] of [-barrel*.63,barrel*.63].entries()) {
        const strap=new T.LatheGeometry([new T.Vector2(r+.001,-.008),new T.Vector2(bandRadius,-.008),new T.Vector2(bandRadius,.008),new T.Vector2(r+.001,.008),new T.Vector2(r+.001,-.008)],48);
        add('Horizontal retaining strap '+(i+1),strap,[x,0,0],[1,0,0]);
        const angle=65*Math.PI/180,z=bandRadius*Math.sin(angle),shape=new T.Shape();
        shape.moveTo(-z,footTop);shape.lineTo(z,footTop);shape.lineTo(z,-bandRadius*Math.cos(angle));
        for(let j=1;j<=20;j++){const a=angle-j*angle*2/20;shape.lineTo(bandRadius*Math.sin(a),-bandRadius*Math.cos(a));}shape.closePath();
        const saddle=new T.ExtrudeGeometry(shape,{depth:.014,steps:1,bevelEnabled:false});saddle.rotateY(-Math.PI*.5);saddle.translate(x+.007,0,0);
        add('Concave support saddle '+(i+1),saddle);
        box('Saddle foot '+(i+1),[.052,.005,.255],[x,railTop+.0025,0]);
        const railFront=-.316-spec.center[2],railBack=.125;
        box('Reservoir support rail '+(i+1),[.052,.004,railBack-railFront],[x,railTop-.002,(railFront+railBack)*.5]);
        for(const side of [-1,1])bolt('Saddle fastening',[x,railTop+.006,side*.116],[0,1,0],.003);
      }
      cylinder('Service-end neck',mouth+.002,.008,[half,0,0],48,[1,0,0]);
      cylinder('Bolted service-end flange',r*.66,.010,[half+.006,0,0],48,[1,0,0]);
      cylinder('Service cover face',r*.57,.003,[half+.0125,0,0],48,[1,0,0]);
      for(let i=0;i<8;i++) {
        const a=i*Math.PI/4;bolt('End flange bolt '+(i+1),[half+.012,r*.52*Math.cos(a),r*.52*Math.sin(a)],[1,0,0],.0035);
      }
      cylinder('End elbow hex adaptor',.016,.016,[half+.022,0,0],6,[1,0,0]);
      const bendRadius=.025,start=half+.030,points=[];
      for(let i=0;i<=12;i++){const a=i*Math.PI/24;points.push(new T.Vector3(start+bendRadius*Math.sin(a),bendRadius*(1-Math.cos(a)),0));}
      const curve=new T.CatmullRomCurve3(points);
      add('Service-end swept elbow',new T.TubeGeometry(curve,20,.010,12,false));
      cylinder('Elbow terminal neck',.010,.020,[start+bendRadius,bendRadius+.010,0],24);
      cylinder('Elbow terminal cap',.012,.004,[start+bendRadius,bendRadius+.022,0],24);
    }
    const geometry=mergeGeometries(parts,false);parts.forEach(p=>p.dispose());
    geometry.computeBoundingBox();geometry.computeBoundingSphere();
    const group=new T.Group();group.position.fromArray(spec.center);group.name=spec.capacity+' '+spec.name;
    group.userData={reconstruction:true,capacityFromReference:spec.capacity,dimensionSource:'approximate reference exterior'};
    const mesh=new T.Mesh(geometry,appearance.surface(null,800+index));mesh.name=spec.name+' exterior';
    const creases=new T.LineSegments(new T.EdgesGeometry(geometry,35),appearance.creases());
    creases.name='Reconstructed vessel mechanical creases';mesh.add(creases);group.add(mesh);root.add(group);
    group.updateMatrixWorld(true);
    return {...spec,index,group,mesh,features,detailBounds,supports,box:new T.Box3().setFromObject(group),triangles:geometry.attributes.position.count/3};
  });
  root.updateMatrixWorld(true);
  return {root,tanks,snapshot:()=>({vessels:tanks.length,reconstructed:true,stage:'exterior review',animated:false,
    capacitiesFromReference:tanks.map(t=>t.capacity),triangles:tanks.reduce((sum,t)=>sum+t.triangles,0),surfaceMeshes:3,
    parts:tanks.map(t=>({key:t.key,kind:t.kind,features:t.features.length,center:t.center,bottomPipeConnection:false}))})};
}

export function createTankLabels(T,stage,tanks,assembly) {
  const overlay=document.createElement('div');overlay.className='circuit-labels tank-labels';overlay.hidden=true;
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');overlay.append(svg);stage.append(overlay);
  const labels=tanks.map(tank=>{
    const path=document.createElementNS(svg.namespaceURI,'path'),dot=document.createElementNS(svg.namespaceURI,'circle'),label=document.createElement('span');
    dot.setAttribute('r','2.4');label.className='circuit-label tank-label';label.hidden=true;
    const title=document.createElement('strong'),text=document.createElement('span');
    title.textContent=tank.capacity;text.textContent=tank.kind==='horizontal'?'Horizontal tank':'Expansion tank';label.append(title,text);
    svg.append(path,dot);overlay.append(label);return {tank,path,dot,label};
  });
  const occluders=[];assembly.traverse(n=>{if(n.isMesh)occluders.push(n);});
  const ray=new T.Raycaster(),towardViewer=new T.Vector3(),origin=new T.Vector3();
  const defer=globalThis.requestIdleCallback?f=>requestIdleCallback(f,{timeout:200}):f=>setTimeout(f,0);
  const cancel=globalThis.cancelIdleCallback?i=>cancelIdleCallback(i):i=>clearTimeout(i);
  let key='',pending=null,ticket=0;
  return {element:overlay,update(camera,selected,shown,moving,includeHidden=false) {
    if(!shown||moving){if(pending!==null)cancel(pending);pending=null;ticket++;key='';overlay.hidden=true;return;}
    const width=stage.clientWidth,height=stage.clientHeight;
    const next=[selected,includeHidden,width,height,...camera.matrixWorld.elements,...camera.projectionMatrix.elements].join(',');
    if(key===next)return;
    if(pending!==null)cancel(pending);const current=++ticket;key=next;overlay.hidden=true;
    const view=camera.clone();view.updateMatrixWorld(true);
    towardViewer.setFromMatrixColumn(view.matrixWorld,2).normalize();
    svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
    let index=0;
    function placeNext() {
      if(current!==ticket)return;
      pending=null;
      const {tank,path,dot,label}=labels[index++];
      label.hidden=true;path.removeAttribute('d');dot.setAttribute('visibility','hidden');
      if(selected<0||selected===tank.index) {
        origin.fromArray(tank.center).addScaledVector(towardViewer,5);ray.set(origin,towardViewer.clone().negate());ray.far=10;
        const own=ray.intersectObject(tank.mesh,false)[0];
        if(own) {
          ray.far=own.distance-.003;
          const covered=ray.intersectObjects(occluders,false).length>0;
          const p=own.point.clone().project(view);
          if((!covered||includeHidden)&&Math.abs(p.x)<.94&&Math.abs(p.y)<.94) {
            const x=(p.x+1)*width*.5,y=(1-p.y)*height*.5;
            const left=includeHidden ? x>100 && (x<=width*.5 || width-x<100) : tank.kind==='vertical';
            const end=left?Math.max(84,x-48):Math.min(width-84,x+48);
            path.setAttribute('stroke-dasharray',covered?'3 3':'none');
            label.classList.toggle('on-right',left);label.style.left=end+'px';label.style.top=(y-8)+'px';label.hidden=false;
            dot.setAttribute('cx',x);dot.setAttribute('cy',y);dot.setAttribute('visibility','visible');
            path.setAttribute('d',`M${x},${y} L${end+(left?6:-6)},${y}`);
          }
        }
      }
      if(index<labels.length)pending=defer(placeNext);else overlay.hidden=false;
    }
    pending=defer(placeNext);
  }};
}
