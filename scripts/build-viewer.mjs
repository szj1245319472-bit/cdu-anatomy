import {build} from 'esbuild';
import {createHash} from 'node:crypto';import {fileURLToPath} from 'node:url';import {relative,resolve,join,basename} from 'node:path';
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,copyFileSync,existsSync,unlinkSync} from 'node:fs';import {tmpdir} from 'node:os';
const root=fileURLToPath(new URL('../',import.meta.url)),out=mkdtempSync(join(tmpdir(),'cdu-esbuild-')),read=p=>readFileSync(resolve(root,p),'utf8').replace(/\r\n/g,'\n'),hash=x=>createHash('sha256').update(x).digest('hex');
const original=name=>{const q=String.fromCharCode(96),r=read('volume-compositor.mjs').match(new RegExp('const '+name+'\\s*=\\s*'+q+'([^'+q+']*)'+q+';'));if(!r)throw Error('Missing CAD shader '+name);return JSON.stringify(r[1]);};
const {profiles}=JSON.parse(read('filter-lod.json')),light=Object.fromEntries(Object.entries(profiles).map(([k,{screenRuns,...v}])=>[k,v]));
const result=await build({absWorkingDir:root,bundle:true,format:'esm',legalComments:'inline',minify:true,entryPoints:['viewer.mjs'],outdir:out,splitting:true,chunkNames:'assets/module-[hash]',metafile:true,define:{CAD_VERTEX:original('VERTEX'),CAD_DRAWING:original('CAD_DRAWING'),COPY_CAD:original('COPY_CAD'),HEAT_SECTION:JSON.stringify(read('viewer/shaders/heat-section.glsl')),PUMP_SECTION:JSON.stringify(read('viewer/shaders/pump-section.glsl')),FILTER_SECTION:JSON.stringify(read('viewer/shaders/filter-section.glsl')),FILTER_PROFILES:JSON.stringify(light)}});
const files=[],entries={};mkdirSync(resolve(root,'assets'),{recursive:true});
for(const [key,meta] of Object.entries(result.metafile.outputs)){
 const abs=resolve(root,key),p=relative(out,abs).replaceAll('\\','/');if(!/^(viewer\.js|assets\/module-[A-Z0-9]+\.js)$/.test(p))throw Error('Unexpected output '+p);
 const bytes=readFileSync(abs);copyFileSync(abs,resolve(root,p));files.push({path:p,bytes:bytes.length,sha256:hash(bytes)});if(meta.entryPoint)entries[basename(meta.entryPoint)]=p;
}
const glb=readFileSync(resolve(root,'model/overview-lite.glb')),prior=resolve(root,'web-assets.json');
if(existsSync(prior))for(const old of JSON.parse(readFileSync(prior,'utf8')).files??[]){if(/^assets\/module-[A-Z0-9]+\.js$/.test(old.path)&&!files.some(v=>v.path===old.path)&&existsSync(resolve(root,old.path)))unlinkSync(resolve(root,old.path));}
const entry=files.find(v=>v.path==='viewer.js');if(!entry||!entries['zh-cn.mjs'])throw Error('Missing JS entry or translation pack');
const manifest={schema:1,version:entry.sha256.slice(0,12),model:{path:'model/overview-lite.glb',bytes:glb.length,sha256:hash(glb)},entries,files:files.sort((a,b)=>a.path.localeCompare(b.path,'en'))};writeFileSync(prior,JSON.stringify(manifest,null,2)+'\n');console.log('Built '+files.length+' verified viewer assets, '+manifest.version);