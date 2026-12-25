import {PDFName,PDFHexString,PDFString} from 'pdf-lib'
// Convert a self-reference to a fragment only when it names this document.
function resolveFragment(href,path){
  const hash=href.indexOf('#')
  if(hash<1||!path)return href
  let file=href.slice(0,hash)
  try{file=decodeURIComponent(file)}catch{return href}
  return file.replace(/^(\.\/)+/,'')===path.split('/').pop()?href.slice(hash):href
}

// Escape PDF string delimiters and encode Unicode without re-encoding existing URLs.
function uri(value){
  return encodeURI(value).replace(/%25([0-9a-f]{2})/gi,'%$1').replaceAll('(','%28').replaceAll(')','%29')
}

// Resolve annotations after pagination so bookmarks and endnotes use actual page references.
export function navigation(doc,headings,links,warnings,anchors,path){
  const ctx=doc.context
  const destination=h=>[h.page.ref,'XYZ',null,h.top,null]
  const targets=new Map(headings.map(h=>[h.id,h]))
  for(const {page,rect,href:raw} of links){
    const href=resolveFragment(raw,path)
    let action
    if(href.startsWith('#')){
      let id=href.slice(1)
      try{id=decodeURIComponent(id)}catch{}
      const target=anchors.get(id)||targets.get(id)
      if(!target){ warnings.add('Unknown section '+href);continue }
      action={Dest:destination(target)}
    }else if(/^(https?:|mailto:)/i.test(href)){
      action={A:{S:'URI',URI:PDFString.of(uri(href))}}
    }else{warnings.add('Link left as text: '+href);continue}
    page.node.addAnnot(ctx.register(ctx.obj({Type:'Annot',Subtype:'Link',Rect:rect,Border:[0,0,0],...action})))
  }
  if(!headings.length)return
  const root={ref:ctx.nextRef(),level:0,children:[]}, stack=[root]
  for(const h of headings){
    while(stack.at(-1).level>=h.level)stack.pop()
    const node={...h,ref:ctx.nextRef(),children:[]}
    stack.at(-1).children.push(node)
    stack.push(node)
  }
  function write(node,info){
    const kids=node.children
    let count=0
    kids.forEach((k,i)=>{
      count+=1+write(k,{Title:PDFHexString.fromText(k.label),Parent:node.ref,Dest:destination(k),Prev:kids[i-1]?.ref,Next:kids[i+1]?.ref})
    })
    ctx.assign(node.ref,ctx.obj({...info,First:kids[0]?.ref,Last:kids.at(-1)?.ref,Count:count||undefined}))
    return count
  }
  write(root,{Type:'Outlines'})
  doc.catalog.set(PDFName.of('Outlines'),root.ref)
}
