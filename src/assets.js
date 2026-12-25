import JSZip from 'jszip'
const image=/\.(png|jpe?g|svg)$/i
const limit=64*1024*1024
function normalized(path){
  const parts=[]
  for(const part of path.replaceAll('\\','/').split('/')){
    if(part==='..') parts.pop()
    else if(part&&part!=='.') parts.push(part)
  }
  return parts.join('/')
}
export async function collect(files,previous){
  const entries=new Map()
  let total=0
  function put(path,data){
    if(entries.size>=500) throw Error('Choose at most 500 files.')
    if((total+=data.size)>limit) throw Error('Choose files under 64 MB in total.')
    if(entries.has(path)) throw Error('Duplicate file name. Use a ZIP to preserve folders.')
    entries.set(path,data)
  }
  for(const file of files){
    if(file.size>limit) throw Error('File exceeds 64 MB.')
    if(/\.zip$/i.test(file.name)){
      const zip=await JSZip.loadAsync(await file.arrayBuffer()).catch(()=>{throw Error('Cannot read this ZIP. Check that it is valid and unencrypted.')})
      const items=Object.values(zip.files).filter(f=>!f.dir&&!/(^|\/)__MACOSX\//.test(f.name)&&(/\.md$/i.test(f.name)||image.test(f.name)))
      if(items.length>500) throw Error('ZIP contains over 500 files.')
      for(const entry of items){
        if(total+entry._data.uncompressedSize>limit) throw Error('Extracted files exceed 64 MB.')
        put(normalized(entry.name),new Blob([await entry.async('uint8array')]))
      }
    }else if(image.test(file.name)||/\.md$/i.test(file.name)) put(normalized(file.webkitRelativePath||file.name),file)
    else throw Error('Unsupported file. Choose .md, .zip, PNG, JPG or SVG.')
  }
  const docs=[...entries.keys()].filter(k=>/\.md$/i.test(k))
  if(docs.length>1) throw Error('Please select just one Markdown document.')
  if(!docs.length&&(!previous||!entries.size)) throw Error('Include a .md file or a ZIP containing one.')
  const path=docs[0]||previous.path
  const source=docs.length?await entries.get(path).text():previous.source
  entries.delete(path)
  if(!source.trim()) throw Error('This Markdown document is empty.')
  const assets=new Map(docs.length?[]:previous.assets)
  for(const [key,data] of entries) assets.set(key,data)
  if([...assets.values()].reduce((s,f)=>s+f.size,0)>limit) throw Error('Images exceed 64 MB.')
  return {source,assets,path,title:path.split('/').pop().slice(0,-3).replace(/[_-]+/g,' ')}
}
export function lookup({assets,path},href){
  if(/^(?:[a-z][\w+.-]*:|\/\/)/i.test(href)) return
  let key=href.split(/[?#]/)[0]
  try{key=decodeURIComponent(key)}catch{}
  const full=normalized((key.startsWith('/')?'':path.slice(0,path.lastIndexOf('/')+1))+key)
  if(assets.has(full)) return [full,assets.get(full)]
  const matches=[...assets].filter(([k])=>k.split('/').pop()===full.split('/').pop())
  if(matches.length===1) return matches[0]
}
export async function rasterize(name,blob){
  const ext=name.split('.').pop().toLowerCase()
  const type=ext==='svg'?'image/svg+xml':ext==='png'?'image/png':'image/jpeg'
  const url=URL.createObjectURL(new Blob([blob],{type}))
  try{
    const img=new Image()
    img.src=url
    await img.decode()
    const w=img.naturalWidth,h=img.naturalHeight
    if(!w||!h) throw Error('No dimensions')
    const scale=Math.min(ext==='svg'?3:1,2600/Math.max(w,h))
    const canvas=document.createElement('canvas')
    canvas.width=Math.max(1,Math.round(w*scale))
    canvas.height=Math.max(1,Math.round(h*scale))
    canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
    const result=await new Promise(resolve=>canvas.toBlob(resolve,type==='image/jpeg'?type:'image/png',0.95))
    return {bytes:await result.arrayBuffer(),width:w,height:h,jpeg:type==='image/jpeg'}
  }finally{URL.revokeObjectURL(url)}
}
