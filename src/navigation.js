import {PDFName,PDFHexString,PDFString} from 'pdf-lib'
export function navigation(doc,headings,links,warnings){
  const ctx=doc.context
  const destination=h=>[h.page.ref,'XYZ',null,h.top,null]
  const targets=new Map(headings.map(h=>[h.id,h]))
  for(const {page,rect,href} of links){
    let action
    if(href.startsWith('#')){
      let id=href.slice(1)
      try{id=decodeURIComponent(id)}catch{}
      const target=targets.get(id)
      if(!target){ warnings.add('Unknown section '+href);continue }
      action={Dest:destination(target)}
    }else if(/^(https?:|mailto:)/i.test(href)){
      action={A:{S:'URI',URI:PDFString.of(href.replace(/[()\\\r\n]/g,c=>encodeURIComponent(c).replace('(','%28').replace(')','%29')))}}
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
