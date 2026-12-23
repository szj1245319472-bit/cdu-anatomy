import * as T from 'three';
import {cadInk,createContactShadow} from '../anatomy-materials.mjs';
import {createHighlight,highlightFragment} from '../component-highlight.mjs';

// The geometry, depth, normals and IDs are cached until the camera changes.
// Pointer fades only run the final, display-sized image pass.
export function createDrawing(canvas,camera,bounds){
  const renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance',alpha:false});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  renderer.setClearColor('#fbfbfa');
  renderer.autoClear=false;
  const gl=renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info');
  const gpu=debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
  const software=/SwiftShader|Basic Render|Software Rasterizer|llvmpipe/i.test(gpu);
  const surface=new T.WebGLRenderTarget(1,1,{count:2,minFilter:T.NearestFilter,magFilter:T.NearestFilter});
  surface.texture.colorSpace=T.LinearSRGBColorSpace;
  surface.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
  const combined=new T.WebGLRenderTarget(1,1,{count:2,minFilter:T.NearestFilter,magFilter:T.NearestFilter});
  combined.texture.colorSpace=T.LinearSRGBColorSpace;
  combined.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
  const ink=new T.WebGLRenderTarget(1,1,{depthBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
  ink.texture.colorSpace=T.LinearSRGBColorSpace;
  const groups=new T.DataTexture(new Uint8Array(256*4),256,4,T.RedFormat);
  const highlight=createHighlight();
  const flat=new T.OrthographicCamera(-1,1,1,-1,0,1),quad=new T.PlaneGeometry(2,2);
  const uniforms={
    uColour:{value:surface.texture},uDepth:{value:surface.depthTexture},uCadSample:{value:surface.textures[1]},
    uTexel:{value:new T.Vector2()},uDepthInTexels:{value:1},
    uContour:{value:new T.Color(cadInk.contour)},uSeam:{value:new T.Color(cadInk.seam)}
  };
  const outline=new T.Mesh(quad,new T.ShaderMaterial({uniforms,vertexShader:CAD_VERTEX,fragmentShader:CAD_DRAWING,
    depthTest:false,depthWrite:false,toneMapped:false}));
  const copy=new T.Mesh(quad,new T.ShaderMaterial({
    uniforms:{uSourceColour:{value:surface.texture},uSourceDepth:{value:surface.depthTexture},uSourceSample:{value:surface.textures[1]}},
    vertexShader:CAD_VERTEX,fragmentShader:COPY_CAD,depthTest:true,depthWrite:true,depthFunc:T.AlwaysDepth,toneMapped:false
  }));
  copy.frustumCulled=false;
  const final=new T.Mesh(quad,new T.ShaderMaterial({
    vertexShader:CAD_VERTEX,
    fragmentShader:'uniform bool uDisplayEncoded;\n'+highlightFragment.replace('gl_FragColor = texture2D(uFrame, vUv);','gl_FragColor = texture2D(uFrame, vUv);if(!uDisplayEncoded)gl_FragColor=linearToOutputTexel(gl_FragColor);'),
    uniforms:{uFrame:{value:ink.texture},uCadSample:{value:surface.textures[1]},uGroups:{value:groups},
      uOpacity:{value:highlight.levels},uActive:{value:false},uCssPixel:{value:new T.Vector2()},uDisplayEncoded:{value:false}},
    depthTest:false,depthWrite:false,toneMapped:false
  }));
  outline.frustumCulled=final.frustumCulled=false;
  const stats={baseFrames:0,rotorFrames:0,partialRotorFrames:0,presentFrames:0,picks:0,pending:0,maxPending:0,gpu,software};
  let scene,width=1,height=1,valid=false,revision=0,pickTarget=surface;
  let dynamicScene=null,currentCad=surface,lastDynamic=-1,dynamicDirty=true;
  const swept=new T.Box3(new T.Vector3(-.125,-.125,-.285),new T.Vector3(.125,.125,.005));
  const rotorRect=new T.Vector4(),projection=new T.Matrix4();
  function drawInk(cad){
    uniforms.uColour.value=cad.texture;uniforms.uDepth.value=cad.depthTexture;uniforms.uCadSample.value=cad.textures[1];
    renderer.setRenderTarget(ink);renderer.render(outline,flat);
  }
  const drawing={
    renderer,highlight,stats,
    get buffers(){return {surface:currentCad,staticSurface:surface,ink};},
    registerSolids(solids){
      for(const [key,entry] of solids)groups.image.data[key]=entry.group;
      groups.needsUpdate=true;
    },
    addStatic(root){
      scene.add(root);root.updateMatrixWorld(true);
      root.traverse(node=>{node.matrixAutoUpdate=false;});
    },
    useDynamics(next){
      if(next===dynamicScene)return;
      dynamicScene=next;dynamicDirty=true;lastDynamic=-1;
      if(!next)currentCad=surface;
    },
    drawDynamics(version,baseChanged){
      if(!dynamicScene)return false;
      if(!baseChanged&&!dynamicDirty&&version===lastDynamic)return false;
      const partial=!baseChanged&&!dynamicDirty&&lastDynamic>=0;
      combined.setSize(surface.width,surface.height);
      if(!partial){
        const box=new T.Box3();
        for(const carrier of dynamicScene.children)if(carrier.visible)box.union(swept.clone().applyMatrix4(carrier.matrix));
        projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
        box.applyMatrix4(projection);
        const w=surface.width,h=surface.height;
        const x=Math.max(0,Math.floor((box.min.x+1)*w*.5)-6),y=Math.max(0,Math.floor((box.min.y+1)*h*.5)-6);
        rotorRect.set(x,y,Math.max(0,Math.min(w,Math.ceil((box.max.x+1)*w*.5)+6)-x),
          Math.max(0,Math.min(h,Math.ceil((box.max.y+1)*h*.5)+6)-y));
      }
      for(const layer of [combined,ink]){
        layer.scissorTest=partial;if(partial)layer.scissor.copy(rotorRect);
      }
      renderer.setRenderTarget(combined);
      renderer.render(copy,flat);
      renderer.render(dynamicScene,camera);
      currentCad=combined;
      drawInk(combined);
      combined.scissorTest=ink.scissorTest=false;
      stats.rotorFrames++;if(partial)stats.partialRotorFrames++;
      lastDynamic=version;dynamicDirty=false;return true;
    },
    useComposite(layer){
      const uniform=final.material.uniforms;
      pickTarget=layer?.target||surface;
      uniform.uFrame.value=layer?.frame||(layer?layer.target.texture:ink.texture);
      uniform.uCadSample.value=pickTarget.textures[1];
      uniform.uDisplayEncoded.value=!!layer?.displayEncoded;
    },
    get revision(){return revision;},
    resize(w,h){
      width=Math.max(1,w);height=Math.max(1,h);
      renderer.setSize(width,height,false);
      final.material.uniforms.uCssPixel.value.set(1/width,1/height);
      valid=false;
      dynamicDirty=true;
    },
    attach(root){
      scene=new T.Scene();scene.background=new T.Color('#fbfbfa');
      scene.add(root,createContactShadow(T,bounds));
      scene.updateMatrixWorld(true);
      scene.traverse(obj=>{obj.matrixAutoUpdate=false;});
      scene.matrixWorldAutoUpdate=false;
      const table=groups.image.data;
      root.children.forEach(node=>{table[node.userData.solidKey]=node.userData.groupId;});
      groups.needsUpdate=true;
    },
    draw(moving){
      const density=Math.min(software?(moving?.8:1.25):(moving?1.25:2),4096/Math.max(width,height));
      const w=Math.max(1,Math.round(width*density)),h=Math.max(1,Math.round(height*density));
      surface.setSize(w,h);ink.setSize(w,h);
      uniforms.uDepthInTexels.value=(camera.far-camera.near)*camera.zoom*h/(camera.top-camera.bottom);
      uniforms.uTexel.value.set(1/w,1/h);
      camera.updateMatrixWorld(true);
      renderer.setRenderTarget(surface);renderer.clear();renderer.render(scene,camera);
      drawInk(surface);currentCad=surface;
      stats.baseFrames++;revision++;valid=true;
    },
    present(){
      if(!valid)return;
      final.material.uniforms.uActive.value=highlight.active;
      renderer.setRenderTarget(null);renderer.clear();renderer.render(final,flat);
      stats.presentFrames++;
    },
    async pick(u,v){
      if(!valid||u<0||u>=1||v<0||v>=1)return 0;
      const source=pickTarget;
      const x=Math.min(source.width-1,Math.floor(u*source.width));
      const y=Math.min(source.height-1,Math.floor((1-v)*source.height));
      const pixel=new Uint8Array(4);
      stats.picks++;stats.maxPending=Math.max(stats.maxPending,++stats.pending);
      try{
        await renderer.readRenderTargetPixelsAsync(source,x,y,1,1,pixel,undefined,1);
        return pixel[2]+256*pixel[3];
      }finally{stats.pending--;}
    }
  };
  return drawing;
}
