import {rgb,TextRenderingMode,setTextRenderingMode,pushGraphicsState,popGraphicsState,setStrokingColor,setLineWidth} from 'pdf-lib'
export const color=s=>rgb(...s.match(/../g).map(v=>parseInt(v,16)/255))
// Inset the stroke so the rounded box stays within the measured line.
function inlineBox(page,x,y,width,pt){
  const stroke=.045*pt
  const w=width-stroke,h=1.36*pt-stroke,r=Math.min(.36*pt,w/2)
  page.drawSvgPath(
    `M${r} 0 H${w-r} Q${w} 0 ${w} ${r} V${h-r} Q${w} ${h} ${w-r} ${h} H${r} Q0 ${h} 0 ${h-r} V${r} Q0 0 ${r} 0 Z`,
    {x:x+stroke/2,y:y+.99*pt-stroke/2,color:color('eff6ff'),borderColor:color('bfd7f2'),borderWidth:stroke}
  )
}
export function typeset(fonts,links,warnings){
  const supported=fonts.map(f=>new Set(f.getCharacterSet()))
  function wrap(runs,size,width,code=false){
    const lines=[]
    let line={pieces:[],width:0},space
    function flush(last=false){
      lines.push({...line,last})
      line={pieces:[],width:0}
      space=null
    }
    function append(piece){
      const prev=line.pieces.at(-1)
      if(prev&&prev.style===piece.style&&prev.font===piece.font&&!prev.space&&!piece.space){
        prev.text+=piece.text
        prev.width+=piece.width
      }else line.pieces.push(piece)
      line.width+=piece.width
    }
    for(const style of runs){
      const pt=style.script?size*.72:style.small?size*.84:style.inline?size*.94:size
      if(style.inline){
        const pad=pt*.42
        // Keep short spans intact and give each wrapped fragment its own border.
        const inner={...style,inline:false,mono:false,highlight:false,color:'17479b'}
        const fragments=wrap([inner],pt,width-2*pad,true)
        for(const fragment of fragments){
          const boxWidth=fragment.width+2*pad
          if(line.width&&line.width+(space?.width||0)+boxWidth>width)flush()
          if(space){append(space);space=null}
          line.pieces.push({fragment,pt,pad,width:boxWidth})
          line.width+=boxWidth
        }
        continue
      }
      const index=style.mono?2:style.italic?1:0
      for(const token of style.text.split(/(\n|[ \t\r]+)/).filter(Boolean)){
        if(token==='\n'){flush(true);continue}
        const chars=Array.from(token,c=>{
          let n=index
          if(!supported[n].has(c.codePointAt(0))){
            n=supported.findIndex(set=>set.has(c.codePointAt(0)))
            if(n<0){warnings.add('Unavailable glyph replaced: '+c);c='?';n=index}
          }
          const font=fonts[n]
          return {text:c,width:font.widthOfTextAtSize(c,pt),font,pt,style}
        })
        if(!code&&/^[ \t\r]+$/.test(token)){
          if(line.width)space={...chars[0],space:true}
          continue
        }
        const total=chars.reduce((a,b)=>a+b.width,0)
        if(line.width&&line.width+(space?.width||0)+total>width&&(!code||total<=width&&token.trim()))flush()
        if(space){append(space);space=null}
        for(const piece of chars){
          if(line.width&&line.width+piece.width>width) flush()
          append(piece)
        }
      }
    }
    flush(true)
    return lines
  }
  function draw(page,line,x,y,width,opts={}){
    const extra=width-line.width
    const gaps=line.pieces.filter(p=>p.space).length
    const gap=opts.justify&&!line.last&&gaps&&extra/gaps<7?extra/gaps:0
    if(opts.align==='center') x+=extra/2
    if(opts.align==='right') x+=extra
    for(const p of line.pieces){
      if(p.fragment){
        inlineBox(page,x,y,p.width,p.pt)
        draw(page,p.fragment,x+p.pad,y,p.fragment.width,{bold:opts.bold})
        x+=p.width
        continue
      }
      const {style,font,pt,text}=p
      const advance=p.width+(p.space?gap:0)
      const baseline=y+(style.script===1?.46:style.script===-1?-.22:0)*pt
      if(style.highlight){
        page.drawRectangle({x,y:baseline-.24*pt,width:advance,height:pt*1.12,
          color:color('fff0ad')})
      }
      const ink=color(style.color||opts.ink||'202936')
      const bold=!p.space&&(style.bold||opts.bold)
      if(bold)page.pushOperators(pushGraphicsState(),setStrokingColor(ink),setLineWidth(pt*.032),setTextRenderingMode(TextRenderingMode.FillAndOutline))
      page.drawText(text,{x,y:baseline,font,size:pt,color:ink})
      if(bold)page.pushOperators(popGraphicsState())
      if(style.href){
        const previous=links.at(-1)
        if(previous?.page===page&&previous.href===style.href&&previous.rect[1]===baseline-pt*.22&&Math.abs(previous.rect[2]-x)<.01){
          previous.rect[2]=x+advance
        }else links.push({page,href:style.href,rect:[x,baseline-pt*.22,x+advance,baseline+pt]})
      }
      if(style.strike)page.drawLine({start:{x,y:y+pt*.3},end:{x:x+p.width,y:y+pt*.3},thickness:.7,color:ink})
      if(style.underline)page.drawLine({start:{x,y:baseline-pt*.14},end:{x:x+advance,y:baseline-pt*.14},thickness:pt*.055,color:ink})
      x+=advance
    }
  }
  return {wrap,draw}
}
