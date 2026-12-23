import * as T from 'three';
import {createPipeFluid,pipeFluidFragment} from '../pipe-fluid.mjs';
import {sectionFragment} from '../thermal-section-shader.mjs';
import {anatomyLiquid} from '../anatomy-liquid.mjs';
import {channelCount} from '../volume-field.mjs';

function originalFunction(token){const start=sectionFragment.indexOf(token),end=sectionFragment.indexOf('\n}\n',start)+3;if(start<0||end<3)throw Error('Missing water function');return sectionFragment.slice(start,end);}
export async function createPipePass({root,circuits,byPart,drawing,camera,uniforms:shared}){
  const field=createPipeFluid(T,root,circuits,byPart);
  const uniforms={...shared,uScene:{value:null},uBaseSample:{value:null},uPipeSpines:{value:field.texture},uPipeVisible:{value:true},uRouteMask:{value:0}};
  const shader=`
  layout(location=1) out vec4 pipeSample;
  varying vec2 vUv;
  uniform sampler2D uScene,uDepth,uBaseSample;
  uniform mat4 uInverseProjection,uCameraWorld;
  uniform vec3 uRayDirection;
  uniform vec4 uTemperatures;
  uniform float uTime,uPixelWorld;
  uniform vec3 uWarmDeep,uWarmLight,uCoolDeep,uCoolLight,uWarmReflection,uCoolReflection,uSteelShade;
  const float RUNS=${channelCount*.5}.0;
  const bool uFilterFluidEnabled=false,uPumpFluidEnabled=false;
  const mat4 uFilterWorldToLocal=mat4(1.0),uPumpWorldToLocal=mat4(1.0);
  const vec2 uPumpPipeSolids=vec2(0.0);
  float filterPipeEnvelope(vec3 p,int solid){return 1.0;}
  ${anatomyLiquid}
  vec3 worldAt(float depth){vec4 p=uInverseProjection*vec4(vUv*2.0-1.0,depth*2.0-1.0,1.0);return (uCameraWorld*vec4(p.xyz/p.w,1.0)).xyz;}
  ${['vec3 temperatureColour(','vec2 waterDetail(','vec3 shadeWater('].map(originalFunction).join('\n')}
  ${pipeFluidFragment}
  void main(){
    vec4 cadPoint=texture2D(uCadSample,vUv);vec2 bytes=floor(cadPoint.ba*255.0+.5);int solid=int(bytes.x+256.0*bytes.y);
    vec3 base=sRGBTransferEOTF(texture2D(uScene,vUv)).rgb;
    vec4 water=solid>0?pipeWaterAt(texture2D(uDepth,vUv).r,normalize(uRayDirection),solid):vec4(0.0);
    gl_FragColor=sRGBTransferOETF(inkOver(water,premul(base,1.0)));
    gl_FragColor.rgb=clamp(gl_FragColor.rgb+liquidDither(uTime)*smoothstep(0.0,1.5/255.0,water.a),0.0,1.0);
    pipeSample=texture2D(uBaseSample,vUv);
  }`;
  const target=new T.WebGLRenderTarget(1,1,{count:2,depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter});
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms,vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:shader,depthTest:false,depthWrite:false,toneMapped:false}));quad.frustumCulled=false;
  const flat=new T.OrthographicCamera(-1,1,1,-1,0,1),renderer=drawing.renderer,previous=renderer.getRenderTarget();renderer.setRenderTarget(target);const pending=renderer.compileAsync(quad,flat);renderer.setRenderTarget(previous);await pending;
  const gl=renderer.getContext();for(const p of renderer.info.programs)if(!gl.getProgramParameter(p.program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p.program)+' '+gl.getAttachedShaders(p.program).map(s=>gl.getShaderInfoLog(s)).join(' '));
  let frames=0;
  return {field,target,uniforms,get frames(){return frames;},render(input,trace){
    target.setSize(input.width,input.height);uniforms.uScene.value=input.texture;uniforms.uBaseSample.value=input.textures[1];
    uniforms.uRouteMask.value=typeof trace==='number'?trace:trace==='all'?15:1<<field.routeIds.get(trace);
    renderer.setRenderTarget(target);renderer.clear();renderer.render(quad,flat);frames++;drawing.useComposite({target,displayEncoded:true});
  }};
}
