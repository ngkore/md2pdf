import {mathRuns} from './math.js'
import {marked} from 'marked'
import Prism from 'prismjs'
import 'prismjs/components/prism-python.js'
import 'prismjs/components/prism-sql.js'
import 'prismjs/components/prism-typescript.js'
import 'prismjs/components/prism-bash.js'
import 'prismjs/components/prism-json.js'
import 'prismjs/components/prism-c.js'
import 'prismjs/components/prism-cpp.js'
import 'prismjs/components/prism-java.js'
import 'prismjs/components/prism-go.js'
import 'prismjs/components/prism-rust.js'
import 'prismjs/components/prism-yaml.js'

const palette={comment:'a2b3c5',keyword:'ff9a87',string:'afe1b2',function:'a2caff',number:'f5c780',boolean:'f5c780',operator:'93dfe5',builtin:'d4b8ff',selector:'afe1b2',property:'a2caff',tag:'ff9a87'}
function highlight(text,lang){
  const grammar=Object.hasOwn(Prism.languages,lang)?Prism.languages[lang]:null
  function walk(t,color='edf1f7'){
    if(typeof t==='string')return [{text:t,mono:true,color}]
    if(Array.isArray(t))return t.flatMap(v=>walk(v,color))
    return walk(t.content,palette[t.type]||color)
  }
  return walk(grammar?Prism.tokenize(text,grammar):text)
}
const entities={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',mdash:'—',ndash:'–',copy:'©'}
function decode(s){
  return s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi,(m,k)=>{
    if(k[0]!=='#')return entities[k]||m
    const n=Number(k.slice(1).replace(/^x/i,'0x'))
    return n<=0x10ffff?String.fromCodePoint(n):m
  })
}
// Apply only paired formatting tags. Never evaluate arbitrary HTML.
const formats={
  u:{underline:true},ins:{underline:true},b:{bold:true},strong:{bold:true},
  i:{italic:true},em:{italic:true},del:{strike:true},s:{strike:true},
  sup:{script:1},sub:{script:-1},mark:{highlight:true},
  code:{mono:true,inline:true},kbd:{mono:true,inline:true},q:{}
}
function inline(tokens,style={}){
  const stack=[]
  const paired=new Map()
  for(const t of tokens){
    if(t.type!=='html')continue
    const match=t.text.match(/^<(\/?)([a-z]+)>$/i)
    if(!match)continue
    const name=match[2].toLowerCase()
    if(!Object.hasOwn(formats,name))continue
    if(!match[1])stack.push({name,t})
    else if(stack.at(-1)?.name===name){
      paired.set(stack.pop().t,{name,opening:true})
      paired.set(t,{name,opening:false})
    }
  }
  const parents=[]
  return tokens.flatMap(t=>{
    switch(t.type){
      case 'br':return [{text:'\n'}]
      case 'checkbox':return []
      case 'image':return [{...style,image:t.href,caption:t.title,text:t.text}]
      case 'codespan':return [{...style,text:t.text,mono:true,inline:true}]
      case 'strong':return inline(t.tokens,{...style,bold:true})
      case 'em':return inline(t.tokens,{...style,italic:true})
      case 'del':return inline(t.tokens,{...style,strike:true})
      case 'link':return inline(t.tokens,{...style,href:t.href,color:'176394'})
      case 'html':{
        if(paired.has(t)){
          const {name,opening}=paired.get(t)
          if(opening){parents.push(style);style={...style,...formats[name]}}
          else style=parents.pop()
          return name==='q'?[{...style,text:opening?'“':'”'}]:[]
        }
        if(/^<br\s*\/?>/i.test(t.text)) return [{text:'\n'}]
        const img=t.text.match(/^\s*<img\b[^>]+>\s*$/i)?.[0]
        if(!img) return [{...style,text:t.text}]
        const attr=k=>img.match(new RegExp('\\b'+k+'\\s*=\\s*["\']([^"\']+)','i'))?.[1]
        return [{image:attr('src'),text:attr('alt')||'',caption:attr('title'),align:attr('align'),width:Number(attr('width'))}]
      }
      default:return t.tokens?inline(t.tokens,style):mathRuns(decode(t.text??t.raw).replace(/\s+/g,' '),style)
    }
  })
}
export function parse(source){
  const blocks=[],used=new Set()
  function visit(tokens,depth=0,quote=false,marker){
    for(let i=0;i<tokens.length;i++){
      const t=tokens[i]
      const base={depth,quote,marker}
      if(t.type==='space'||t.type==='checkbox')continue
      if(t.type==='list'){
        t.items.forEach((item,i)=>visit(item.tokens,depth+1,quote,item.task?(item.checked?'[x]':'[ ]'):t.ordered?(t.start+i)+'.':'•'))
       }else if(t.type==='blockquote'){
        const pattern=/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\][^\S\n]*(?:\n|$)/i
        const match=t.text.match(pattern)
        if(!match){visit(t.tokens,depth,true);continue}
        let body=t.text.slice(match[0].length)
        // Accept an empty unquoted line between a marker and its quoted body.
        const j=i+(tokens[i+1]?.type==='space'?2:1)
        if(!body.trim()&&tokens[j]?.type==='blockquote'&&!pattern.test(tokens[j].text)){
          body=tokens[j].text
          i=j
        }
        const start=blocks.length
        visit(marked.lexer(body),depth,true)
        const content=blocks.splice(start)
        const paragraphs=[]
        while(content[0]?.kind==='text'&&content[0].depth===depth){
          paragraphs.push(content.shift().runs)
        }
        blocks.push({...base,kind:'callout',type:match[1].toUpperCase(),paragraphs},...content)
      }
      else if(t.type==='hr')blocks.push({...base,kind:'rule'})
      else if(t.type==='table')blocks.push({...base,kind:'table',align:t.align,rows:[t.header,...t.rows].map(row=>row.map(cell=>inline(cell.tokens)))})
      else if(t.type==='code')blocks.push({...base,kind:'code',runs:highlight(t.text.replaceAll('\t','    '),(t.lang||'').split(/\s/)[0].toLowerCase())})
      else if(t.type==='heading'){
        const runs=inline(t.tokens),label=runs.map(r=>r.text).join('').trim()||'Untitled'
        const slug=label.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu,'').replace(/\s/g,'-')
        let id=slug,count=0
        while(used.has(id))id=slug+'-'+(++count)
        used.add(id)
        blocks.push({...base,kind:'heading',level:t.depth,label,id,runs})
      }else{
        let runs=[]
        function flush(){
          if(runs.some(r=>r.text.trim()))blocks.push({...base,kind:'text',runs})
          runs=[]
        }
        for(const r of inline(t.tokens||[t])){
          if(r.image){flush();blocks.push({...base,kind:'image',...r})}
          else runs.push(r)
        }
        flush()
      }
      marker=undefined
    }
  }
  visit(marked.lexer(source))
  return blocks
}
