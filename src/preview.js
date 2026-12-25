const $=id=>document.getElementById(id)
const stage=$('stage'),pages=$('pages')
let pdf,zoom=100,current=3,observer,width,version=0
function update(n){
  current=n
  $('current').textContent=n
  $('prev').disabled=n<=1
  $('next').disabled=!pdf||n>=pdf.numPages
}
function jump(n,distance=0){
  const node=pages.children[n-1]
  if(node){
    stage.scrollTop=node.offsetTop-pages.offsetTop-parseFloat(getComputedStyle(pages).paddingTop)+distance
    update(n)
  }
}
async function render(node,doc,num){
  if(node.childNodes.length)return
  const p=await doc.getPage(num)
  if(!node.isConnected||node.childNodes.length)return
  const canvas=document.createElement('canvas')
  const scale=node.clientWidth/p.getViewport({scale:1}).width
  const view=p.getViewport({scale})
  const viewport=p.getViewport({scale:scale*Math.max(1.6,Math.min(devicePixelRatio,2.5))})
  canvas.width=Math.ceil(viewport.width)
  canvas.height=Math.ceil(viewport.height)
  node.append(canvas)
  await p.render({canvasContext:canvas.getContext('2d'),viewport}).promise
  for(const a of await p.getAnnotations()){
    if(!a.dest&&!a.url)continue
    const link=document.createElement('a')
    const [x,y,x2,y2]=view.convertToViewportRectangle(a.rect)
    Object.assign(link.style,{left:x+'px',top:y2+'px',width:(x2-x)+'px',height:(y-y2)+'px'})
    if(a.dest){
      const index=await doc.getPageIndex(a.dest[0])
      link.href='#page-'+(index+1)
      const distance=a.dest[1]?.name==='XYZ'?Math.max(0,view.height-a.dest[3]*scale-24):0
      link.onclick=e=>{e.preventDefault();jump(index+1,distance)}
      link.setAttribute('aria-label','Go to page '+(index+1))
    }else{
      link.href=a.url
      link.target='_blank'
      link.rel='noopener noreferrer'
      link.title=a.url
    }
    node.append(link)
  }
}
function layout(){
  if(!pdf||pages.hidden)return
  width=stage.clientWidth
  const w=Math.min(790,width-(width<550?24:80))*zoom/100
  const doc=pdf
  observer?.disconnect()
  pages.replaceChildren()
  observer=new IntersectionObserver(events=>{
    for(const entry of events){
      const node=entry.target
      if(entry.isIntersecting)render(node,doc,+node.dataset.page).catch(err=>{
        if(node.isConnected){node.textContent='Preview unavailable. Download to view this page.';console.error(err)}
      })
      else if(Math.abs(+node.dataset.page-current)>3)node.replaceChildren()
    }
  },{root:stage,rootMargin:'350px 0px'})
  for(let n=1;n<=pdf.numPages;n++){
    const node=document.createElement('div')
    node.className='page'
    node.dataset.page=n
    node.style.width=w+'px'
    node.style.height=w*doc.ratio+'px'
    pages.append(node)
    observer.observe(node)
  }
  $('scale').textContent=zoom+'%'
  $('total').textContent='of '+pdf.numPages
  jump(current)
}
export function clear(){
  version++
  observer?.disconnect()
  pages.replaceChildren()
  pdf?.destroy()
  pdf=null
  $('pager').hidden=true
}
export async function show(bytes,start,bodyStart){
  clear()
  const id=version
  const library=await import(globalThis.portable?.viewer||'./pdf.min.mjs')
  library.GlobalWorkerOptions.workerSrc=globalThis.portable?.worker||new URL('./pdf.worker.min.mjs',location.href).href
  const doc=await library.getDocument({data:bytes.slice(),isEvalSupported:false}).promise
  const {width,height}=(await doc.getPage(1)).getViewport({scale:1})
  if(id!==version){doc.destroy();return}
  pdf=doc
  doc.ratio=height/width
  current=start?bodyStart:Math.min(current,doc.numPages)
  $('pager').hidden=pages.hidden
  layout()
}
stage.onscroll=()=>{
  if(pdf&&!pages.hidden&&pages.children.length){
    const step=pages.children[0].offsetHeight+24
    update(Math.min(pdf.numPages,Math.max(1,1+Math.floor((stage.scrollTop+stage.clientHeight*.45-24)/step))))
  }
}
new ResizeObserver(()=>{if(width!==stage.clientWidth)layout()}).observe(stage)
$('prev').onclick=()=>jump(current-1)
$('next').onclick=()=>jump(current+1)
for(const [id,delta] of [['more',10],['less',-10],['scale',0]]){
  $(id).onclick=()=>{zoom=delta?Math.min(200,Math.max(60,zoom+delta)):100;layout()}
}
$('wide').onclick=()=>document.querySelector('article').classList.toggle('full')
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelector('article').classList.remove('full')})
function switchView(raw){
  pages.hidden=$('tools').hidden=raw
  $('pager').hidden=raw||!pdf
  $('raw').hidden=!raw
  $('source').classList.toggle('active',raw)
  $('preview').classList.toggle('active',!raw)
  if(raw)stage.scrollTop=0
  else layout()
}
$('source').onclick=()=>switchView(true)
$('preview').onclick=()=>switchView(false)
