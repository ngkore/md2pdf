import {collect} from './assets.js'
import {generate} from './pdf.js'
import {show,clear} from './preview.js'

const $=id=>document.getElementById(id)
let data,example=false,revision=0,fileUrl,timer,fonts
async function asset(path){
  if(globalThis.portable)return globalThis.portable[path]
  const res=await fetch('./'+path)
  if(!res.ok)throw Error('Could not load '+path+'. Rebuild the app and reload.')
  return new Uint8Array(await res.arrayBuffer())
}
function message(text){
  $('alert').hidden=!text
  $('alert').textContent=text
}
function busy(){
  clearTimeout(timer)
  $('save').disabled=true
  $('save').querySelector('span').textContent='Preparing PDF…'
  $('summary').textContent=''
  message('')
  if(fileUrl)URL.revokeObjectURL(fileUrl)
  fileUrl=null
  return ++revision
}
function failed(err){
  clear()
  $('save').querySelector('span').textContent='Generate PDF'
  $('save').disabled=!data
  message(err.message||'Conversion failed. Check the document and images.')
}
async function convert(id,start=false){
  if(!data)return
  try{
    fonts??=await Promise.all(['regular.ttf','italic.ttf','mono.ttf'].map(asset))
    const result=await generate({...data,paper:$('paper').value,title:$('title').value.trim()||data.title},fonts)
    if(id!==revision)return
    fileUrl=URL.createObjectURL(new Blob([result.bytes],{type:'application/pdf'}))
    $('save').disabled=false
    $('save').querySelector('span').textContent='Download PDF'
    $('summary').textContent=result.pages+' pages  ·  '+(result.bytes.length/1048576).toFixed(2)+' MB'
    message(result.warnings.join('\n'))
    try{await show(result.bytes,start,result.bodyStart)}
    catch(err){
      if(id===revision)message([...result.warnings,'PDF ready. Preview unavailable in this browser.'].join('\n'))
      console.error(err)
    }
  }catch(err){if(id===revision)failed(err)}
}
async function load(files){
  const id=busy()
  try{
    const selected=files||[new File([await asset('example.zip')],'example.zip')]
    const fresh=!files||selected.some(f=>/\.(md|zip)$/i.test(f.name))
    const next=await collect(selected,example&&fresh?null:data)
    if(id!==revision)return
    example=!files
    data=next
    $('filename').textContent=data.path.split('/').pop()
    $('sample').hidden=!example
    $('reset').hidden=example
    $('count').textContent=data.assets.size?data.assets.size+' image'+(data.assets.size===1?'':'s'):'Add images'
    if(fresh)$('title').value=data.title
    $('raw').textContent=data.source
    clear()
    await convert(id,fresh)
  }catch(err){if(id===revision)failed(err)}
}
$('guide').onclick=()=>document.querySelector('dialog').showModal()
$('drop').onclick=$('assets').onclick=()=>$('files').click()
$('files').onchange=e=>{
  const files=[...e.target.files]
  e.target.value=''
  if(files.length)load(files)
}
$('reset').onclick=()=>load()
document.ondragover=e=>{e.preventDefault();document.body.classList.add('drag')}
document.ondragleave=e=>{if(!e.relatedTarget)document.body.classList.remove('drag')}
document.ondrop=e=>{
  e.preventDefault()
  document.body.classList.remove('drag')
  if(e.dataTransfer.files.length)load([...e.dataTransfer.files])
}
$('title').oninput=$('paper').onchange=()=>{
  const id=busy()
  timer=setTimeout(()=>convert(id),320)
}
$('save').onclick=()=>{
  if(!fileUrl){convert(busy());return}
  const link=document.createElement('a')
  link.download=($('title').value.trim()||data.title).replace(/[\\/:*?"<>|]/g,'-')+'.pdf'
  link.href=fileUrl
  link.click()
}
load()
