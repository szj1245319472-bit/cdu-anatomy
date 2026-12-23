// Deploy only allowlisted website files. The historical CAD archive is never restored or shipped.
import {readFileSync,writeFileSync,mkdirSync,existsSync,readdirSync,unlinkSync} from 'node:fs';import {createHash} from 'node:crypto';import {resolve,dirname} from 'node:path';import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url)),site=resolve(root,'_site'),raw=p=>readFileSync(resolve(root,p)),hash=b=>createHash('sha256').update(b).digest('hex');
const m=JSON.parse(raw('web-assets.json'));if(m.schema!==1||m.model.path!=='model/overview-lite.glb'||m.model.bytes!==5787856)throw Error('Unexpected release manifest');
const verify=(e,b)=>{if(b.length!==e.bytes||hash(b)!==e.sha256)throw Error('Checksum mismatch: '+e.path);};const copy=(p,b)=>{const f=resolve(site,p);mkdirSync(dirname(f),{recursive:true});writeFileSync(f,b);};
const model=raw(m.model.path);verify(m.model,model);const entry=m.files.find(f=>f.path==='viewer.js');if(!entry||entry.sha256.slice(0,12)!==m.version)throw Error('Entry signature mismatch');
for(const f of m.files){if(!/^(viewer\.js|assets\/module-[A-Z0-9]+\.js)$/.test(f.path))throw Error('Invalid public path');const b=raw(f.path);verify(f,b);copy(f.path,b);}
const template=raw('index.html').toString('utf8').replace(/\r\n/g,'\n');if(!template.includes('src="./viewer.js"')||!template.includes('</head>'))throw Error('Missing HTML binding');
const css=raw('style.css').toString('utf8')+'\n'+raw('viewer/compat.css').toString('utf8');
const html=template.replace('href="./style.css"','href="./style.css?v='+hash(css).slice(0,12)+'"').replace(/(<meta name="cdu-model-bytes" content=")\d+(")/,(_,a,b)=>a+model.length+b).replace('</head>','  <link rel="preload" href="./overview-lite.glb" as="fetch" crossorigin>\n</head>').replace('src="./viewer.js"','src="./viewer.js?v='+m.version+'"');
copy('index.html',html);copy('style.css',css);copy('assets/mbrk-logo.png',raw('assets/mbrk-logo.png'));copy('overview-lite.glb',model);
for(const p of ['THIRD_PARTY_NOTICES.md','THREE-LICENSE.txt','reference/package/LICENSE'])copy(p,raw(p));
const old=resolve(site,'overview.glb');if(existsSync(old))unlinkSync(old);
for(const file of readdirSync(resolve(site,'assets')))if(/^module-[A-Z0-9]+\.js$/.test(file)&&!m.files.some(x=>x.path==='assets/'+file))unlinkSync(resolve(site,'assets',file));
console.log('Pages site: '+m.version+'; lightweight model '+model.length+' bytes; full CAD not published.');