import {PDFDocument,PageSizes} from 'pdf-lib'
import * as fontAdapter from './fonts.js'
import {parse} from './parse.js'
import {typeset,color} from './text.js'
import {lookup,rasterize} from './assets.js'
import {navigation} from './navigation.js'

const margin=72
export async function generate(input,fontData,decode=rasterize){
  const doc=await PDFDocument.create()
  doc.setTitle(input.title)
  doc.setCreator('md2pdf')
  doc.registerFontkit(fontAdapter)
  const fonts=await Promise.all(fontData.map(bytes=>doc.embedFont(bytes)))
  const links=[],headings=[],anchors=new Map(),warnings=new Set(),images=new Map()
  const {wrap,draw}=typeset(fonts,links,warnings)
  const [W,H]=input.paper==='Letter'?PageSizes.Letter:PageSizes.A4
  const width=W-2*margin, bottom=H-margin,capacity=H-2*margin
  const add=()=>doc.addPage([W,H])
  const cover=add(),toc=add()
  let page=add(),top=margin
  function next(){page=add();top=margin}
  function room(h){if(top>margin&&top+h>bottom)next()}
  function label(p,text,x,y,size,area,opts){
    draw(p,wrap([{text}],size,area)[0],x,H-y,area,opts)
  }
  function box(x,y,w,h,fill){
    page.drawRectangle({x,y:H-y-h,width:w,height:h,color:color(fill)})
  }
  // Place the marker only after the block has chosen its page.
  function marker(b,x,size=11){
    if(!b.marker)return
    const end=x-4-Math.min(b.quote||0,5)*15
    label(page,b.marker,margin,top+size,size,Math.max(20,end-margin),{align:'right',ink:'29618b'})
    b.marker=undefined
  }
  function callout(b,x,w){
    const accents={
      NOTE:['245c9d','f0f6fd'],TIP:['12634c','eef8f3'],
      IMPORTANT:['69429a','f6f2fc'],WARNING:['86520a','fff8e6'],
      CAUTION:['a02b3b','fff1f2']
    }
    const [ink,fill]=accents[b.type]
    const lines=b.paragraphs.flatMap(runs=>wrap(runs,10.6,w-30))
    const lead=15.6, fixed=37
    room(Math.min(capacity,fixed+lines.length*lead))
    marker(b,x)
    do{
      const count=Math.floor((bottom-top-fixed)/lead)
      const part=lines.splice(0,count)
      const height=fixed+part.length*lead
      box(x,top,w,height,fill)
      box(x,top,2.5,height,ink)
      label(page,b.type,x+15,top+18,10,w-30,{bold:true,ink})
      part.forEach((line,i)=>draw(page,line,x+15,H-top-35-i*lead,w-30,{ink:'283440'}))
      top+=height
      if(lines.length)next()
    }while(lines.length)
    top+=10
  }
  function codeBlock(b,x,w){
    const lines=wrap(b.runs,9.4,w-26,true),lead=14
    const height=lines.length*lead+22
    room(height<=capacity?height:lead*3+22)
    while(lines.length){
      const count=Math.floor((bottom-top-22)/lead)
      if(count<1){next();continue}
      marker(b,x)
      const part=lines.splice(0,count)
      const h=part.length*lead+22
      page.drawSvgPath('M4 0 H'+(w-4)+' q4 0 4 4 v'+(h-8)+' q0 4 -4 4 H4 q-4 0 -4 -4 V4 q0 -4 4 -4 Z',{x,y:H-top,color:color('222b38')})
      part.forEach((line,i)=>draw(page,line,x+13,H-top-21-i*lead,w-26))
      top+=h
      if(lines.length)next()
    }
    top+=12
  }
  async function table(b,x,w){
    const n=b.rows[0].length,cw=w/n,pad=Math.min(8,cw*.1)
    if(cw<26)throw Error('Table too wide. Divide it into fewer columns.')
    const size=n>6?8.5:9.6,lead=size+4
    const rows=[]
    for(const cells of b.rows){
      const row=[]
      for(const cell of cells){
        const lines=[]
        let runs=[]
        for(const run of cell){
          if(run.image===undefined){runs.push(run);continue}
          if(runs.length)lines.push(...wrap(runs,size,cw-pad*2))
          runs=[]
          const pic=await resolveImage(run)
          if(!pic){runs.push({text:run.text||'[Missing image]'});continue}
          const fw=Math.min(cw-2*pad,pic.width*.75,90*pic.width/pic.height)
          const h=fw*pic.height/pic.width
          lines.push({pic,fw,h})
          for(let index=1;index<Math.ceil(h/lead);index++)lines.push(null)
          if(run.caption)runs.push({text:run.caption,italic:true})
        }
        if(runs.length||!lines.length)lines.push(...wrap(runs,size,cw-pad*2))
        row.push(lines)
      }
      rows.push(row)
    }
    const length=row=>Math.max(...row.map(cell=>cell.length))
    const height=row=>length(row)*lead+12
    const header=rows[0],hh=height(header)
    if(hh>capacity-lead-12)throw Error('Table header is too tall for one page.')
    function paint(row,i,offset,count){
      const h=count*lead+12
      box(x,top,w,h,!i?'d7e8f6':i%2?'ffffff':'eff6fc')
      row.forEach((cell,j)=>cell.slice(offset,offset+count).forEach((line,k)=>{
        if(!line)return
        if(line.pic){
          page.drawImage(line.pic.ref,{x:x+j*cw+(cw-line.fw)/2,y:H-top-6-k*lead-line.h,width:line.fw,height:line.h})
          return
        }
        draw(page,line,x+j*cw+pad,H-top-6-size-k*lead,cw-2*pad,{bold:!i,align:b.align[j],ink:!i?'173955':'263645'})
      }))
      top+=h
      box(x,top-.45,w,.45,'cfdeeb')
    }
    room(hh+(rows[1]?Math.min(height(rows[1]),capacity-hh):0))
    marker(b,x)
    paint(header,0,0,length(header))
    for(let i=1;i<rows.length;i++){
      const row=rows[i]
      if(height(row)>capacity-hh&&row.some(cell=>cell.some(line=>line?.pic)))throw Error('Separate images from table rows taller than a page.')
      let offset=0
      while(offset<length(row)){
        if(bottom-top<Math.min(height(row),capacity-hh)-.001){next();paint(header,0,0,length(header))}
        const count=Math.min(length(row)-offset,Math.floor((bottom-top-12+.001)/lead))
        paint(row,i,offset,count)
        offset+=count
      }
    }
    top+=13
  }
  async function resolveImage(b){
    const pair=lookup(input,b.image)
    if(pair&&!images.has(pair[0])){
      try{
        const data=await decode(...pair)
        const ref=await (data.jpeg?doc.embedJpg(data.bytes):doc.embedPng(data.bytes))
        images.set(pair[0],{...data,ref})
      }catch{warnings.add('Cannot decode image: '+b.image)}
    }
    const pic=pair&&images.get(pair[0])
    if(!pair)warnings.add('Missing or nonlocal image: '+b.image)
    return pic
  }
  async function figure(b,x,w){
    const pic=await resolveImage(b)
    if(!pic){
      paragraph({...b,kind:'text',runs:[{text:'[Image unavailable — '+(b.text||b.image)+']',italic:true}]},x,w)
      return
    }
    const caption=b.caption?wrap([{text:b.caption,italic:true}],9,w):[]
    const ch=caption.length?caption.length*13+5:0
    if(ch>capacity*.4)throw Error('Shorten the image caption to fit this page.')
    const ratio=pic.height/pic.width
    let fw=Math.min(w,(b.width>0?b.width:pic.width)*.75,capacity*.55/ratio)
    if(top+fw*ratio+ch>bottom&&(bottom-top-ch)>fw*ratio*.76)fw=(bottom-top-ch)/ratio
    const h=fw*ratio
    room(h+ch)
    if(b.anchor)anchors.set(b.anchor,{page,top:H-top})
    marker(b,x)
    const fx=x+(b.align==='left'?0:b.align==='right'?w-fw:(w-fw)/2)
    page.drawImage(pic.ref,{x:fx,y:H-top-h,width:fw,height:h})
    if(b.href)links.push({page,href:b.href,rect:[fx,H-top-h,fx+fw,H-top]})
    top+=h
    caption.forEach((line,i)=>draw(page,line,x,H-top-14-i*13,w,{align:'center',ink:'506579'}))
    top+=ch+12
  }
  function paragraph(b,x,w,after){
    const level=b.level,size=level?[24,18,14.5,12.5,11.5,10.8][level-1]:11
    const lead=size*1.48
    const lines=wrap(b.runs,size,w)
    if(level){
      for(const run of b.runs)if(run.image)warnings.add('Heading uses image alt text: '+run.image)
      if(top>margin)top+=level<=2?10:4
      const following=after?.kind==='code'?Math.min(capacity,22+14*wrap(after.runs,9.4,w-26,true).length):40
      room(lines.length*lead+7+(following+lines.length*lead+7<=capacity?following:40))
      headings.push({...b,page,top:H-top,number:doc.getPageCount()})
    }
    room(Math.min(lines.length,2)*lead)
    if(b.anchor)anchors.set(b.anchor,{page,top:H-top})
    marker(b,x,Math.min(size,11))
    for(let i=0;i<lines.length;i++){
      if(lines.length-i===2)room(2*lead)
      room(lead)
      for(let d=0;d<Math.min(b.quote||0,5);d++)box(x-11-d*15,top,2,lead,'8bb3d2')
      draw(page,lines[i],x,H-top-size,w,{bold:!!level,justify:!level&&!b.align,align:b.align,ink:b.quote?'466078':level?'142c42':'283440'})
      top+=lead
    }
    top+=b.depth?4:level?6:9
  }
  const blocks=parse(input.source,warnings)
  for(const [i,b] of blocks.entries()){
    const markerWidth=b.marker?fonts[0].widthOfTextAtSize(b.marker,11)+6:0
    const listIndent=Math.max(b.depth*25,markerWidth)
    const indent=Math.min(width*.55,listIndent+Math.min(b.quote||0,5)*15),x=margin+indent,w=width-indent
    switch(b.kind){
      case 'callout':callout(b,x,w);break
      case 'image':await figure(b,x,w);break
      case 'code':codeBlock(b,x,w);break
      case 'table':await table(b,x,w);break
      case 'rule':room(12);marker(b,x);box(x,top+3,w,.8,'c4d2de');top+=15;break
      default:paragraph(b,x,w,blocks[i+1])
    }
  }
  // With the final body page references available, fill the two reserved pages.
  let titleSize=36,title
  do{
    title=wrap([{text:input.title}],titleSize,width-40)
    if(title.length*titleSize*1.35<capacity*.8)break
    titleSize-=2
  }while(titleSize>=14)
  if(titleSize<14)throw Error('Title too long for the cover.')
  title.forEach((line,i)=>draw(cover,line,margin+20,H/2+(title.length-1-2*i)*titleSize*.675-titleSize*.32,width-40,{align:'center',bold:true,ink:'142c42'}))
  label(toc,'Table of contents',margin,margin+24,24,width,{bold:true,ink:'142c42'})
  if(!headings.length){
    label(toc,'Document',margin,margin+64,11,width)
    label(toc,'3',margin,margin+64,11,width,{align:'right'})
    toc.node.addAnnot(doc.context.register(doc.context.obj({Type:'Annot',Subtype:'Link',Rect:[margin,H-margin-68,W-margin,H-margin-51],Border:[0,0,0],Dest:[doc.getPage(2).ref,'Fit']})))
  }
  let fitted=false
  for(const cols of [1,2]){
    for(const size of [11,10,9,8]){
      const col=(width-22*(cols-1))/cols
      let y=margin+49,c=0
      const entries=headings.map(h=>{
        const indent=(h.level-1)*size*.95
        const lines=wrap([{text:h.label}],size,col-indent-28)
        const height=lines.length*size*1.4+size*.55
        if(y+height>bottom){c++;y=margin+49}
        const pos={x:margin+c*(col+22),y,indent,lines,h}
        y+=height
        return pos
      })
      if(c>=cols||y>bottom)continue
      for(const {x,y,indent,lines,h} of entries){
        lines.forEach((line,i)=>draw(toc,line,x+indent,H-y-size-i*size*1.4,col-indent-28,{bold:h.level===1,ink:h.level===1?'142c42':'3e556b'}))
        label(toc,String(h.number),x,y+size,size,col,{align:'right',ink:'235880'})
        links.push({page:toc,href:'#'+h.id,rect:[x,H-y-lines.length*size*1.4,x+col,H-y]})
      }
      fitted=true
      break
    }
    if(fitted)break
  }
  if(!fitted)throw Error('Contents exceed one page. Shorten headings or reduce their number.')
  doc.getPages().forEach((p,i)=>{
    if(i) label(p,String(i+1),margin,H-margin/2,9,width,{align:'center',ink:'4c6071'})
  })
  navigation(doc,headings,links,warnings,anchors,input.path)
  return {bytes:await doc.save(),warnings:[...warnings],pages:doc.getPageCount(),headings:headings.map(({label,number})=>({label,number}))}
}
