// English is original authoring copy. Chinese is fetched only after an explicit choice or a saved preference.
const key='cdu-anatomy.language.v1',attrs=['title','aria-label','aria-valuetext','alt','placeholder'];
export function installLanguage(){
  const menu=document.querySelector('.breadcrumbs'),button=document.createElement('button');
  button.type='button';button.className='language-toggle';button.id='language-toggle';
  menu.after(button);
  let current='en',requested='en',generation=0,translator,pack;
  const originals=new WeakMap(),properties=new WeakMap();
  function getSaved(){try{return localStorage.getItem(key)==='zh-CN'?'zh-CN':'en';}catch{return 'en';}}
  function save(v){try{localStorage.setItem(key,v);}catch{/* storage can be disabled */}}
  const excluded=n=>!!n?.closest?.('#language-toggle,script,style,noscript,template');
  function item(node,attribute){
    const v=attribute?node.getAttribute(attribute):node.data;if(!v||(!attribute&&!v.trim()))return;
    let map=attribute?properties.get(node):originals;if(attribute&&!map){map=new Map();properties.set(node,map);}
    const k=attribute||node,prev=map.get(k),source=prev&&prev.out===v?prev.source:v;
    const out=current==='zh-CN'?translator(source):source;
    if(out===source)map.delete(k);else map.set(k,{source,out});
    if(out!==v){if(attribute)node.setAttribute(attribute,out);else node.data=out;}
  }
  function visit(n){
    if(n.nodeType===3){if(!excluded(n.parentElement))item(n);return;}
    if(n.nodeType!==1||excluded(n))return;
    for(const a of attrs)if(n.hasAttribute(a))item(n,a);
    for(let child=n.firstChild;child;child=child.nextSibling)visit(child);
  }
  const observer=new MutationObserver(records=>{
    if(current!=='zh-CN')return;
    for(const r of records){
      if(r.type==='childList'){for(const n of r.addedNodes)visit(n);}
      else if(r.type==='characterData'){if(!excluded(r.target.parentElement))item(r.target);}
      else if(!excluded(r.target))item(r.target,r.attributeName);
    }
  });
  function label(){
    const zh=current==='zh-CN';button.textContent=zh?'English':'中文';
    button.lang=zh?'en':'zh-CN';
    const name=zh?'切换为英语':'Switch to Simplified Chinese';button.title=name;
    // The accessible name follows the current interface; mark the target-language label separately.
    button.removeAttribute('lang');button.setAttribute('aria-label',name);
    const text=document.createElement('span');text.lang=zh?'en':'zh-CN';text.textContent=button.textContent;button.replaceChildren(text);
  }
  async function change(target,manual=false){
    requested=target;const token=++generation;
    if(target==='zh-CN'&&!translator){
      try{pack??=import('./zh-cn.mjs');translator=(await pack).translate;}
      catch(e){pack=null;if(token===generation){requested=current;button.title='Chinese could not load. Try again.';}return;}
    }
    if(token!==generation)return;
    observer.disconnect();current=target;document.documentElement.lang=current;
    if(manual)save(current);label();visit(document.documentElement);
    if(current==='zh-CN'){observer.observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attrs});}
  }
  label();if(getSaved()==='zh-CN')change('zh-CN');
  button.addEventListener('click',()=>change(requested==='en'?'zh-CN':'en',true));
}
