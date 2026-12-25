import {mathRuns} from './math.js'
import {marked} from 'marked'
import {tokenize} from './notes.js'
import {entities} from './entities.js'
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
  return walk(grammar&&typeof grammar==='object'?Prism.tokenize(text,grammar):text)
}
// Decode character references in prose and link destinations, never in code.
function decode(s){
  return s.replace(/&(#x[\da-f]{1,6}|#\d{1,7}|[a-z][a-z0-9]+);/gi,(m,k)=>{
    if(k[0]!=='#')return Object.hasOwn(entities,k)?entities[k]:m
    const n=Number(k.slice(1).replace(/^x/i,'0x'))
    return !n||n>0x10ffff||(n>=0xd800&&n<=0xdfff)?'\ufffd':String.fromCodePoint(n)
  })
}

// Read simple HTML attributes as strings without creating live browser elements.
function attr(tag,key){
  const found=tag.match(new RegExp('\\s'+key+'\\s*=\\s*(?:"([^"]*)"|\\x27([^\\x27]*)\\x27|([^\\s>]+))','i'))
  return found?decode(found[1]??found[2]??found[3]):undefined
}

// Apply only paired formatting tags. Never evaluate arbitrary HTML.
const formats={
  u:{underline:true},ins:{underline:true},b:{bold:true},strong:{bold:true},
  i:{italic:true},em:{italic:true},del:{strike:true},s:{strike:true},
  sup:{script:1},sub:{script:-1},mark:{highlight:true},
  code:{mono:true,inline:true},kbd:{mono:true,inline:true},q:{},a:{},span:{},summary:{bold:true},small:{small:true},strike:{strike:true},figcaption:{italic:true}
}
// Only matched, allowlisted tags can affect subsequent text.
function inline(tokens,style={}){
  const stack=[]
  const paired=new Map()
  for(const t of tokens){
    if(t.type!=='html')continue
    const match=t.text.match(/^<(\/?)([a-z]+)(?:\s[^>]*)?>$/i)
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
      case 'noteReference':return t.number?[{...style,text:'['+t.number+']',href:'#fn:'+t.number,script:1,color:'176394'}]:[{...style,text:t.raw}]
      case 'image':return [{...style,image:decode(t.href),caption:t.title&&decode(t.title),text:inline(t.tokens).map(r=>r.text).join('')}]
      case 'codespan':return [{...style,text:t.text,mono:true,inline:true}]
      case 'strong':return inline(t.tokens,{...style,bold:true})
      case 'em':return inline(t.tokens,{...style,italic:true})
      case 'del':return inline(t.tokens,{...style,strike:true})
      case 'link':{
        const automatic=t.raw.startsWith('<')||t.raw===t.text
        const href=automatic?t.href:decode(t.href)
        const link={...style,href,color:'176394'}
        return automatic?[{...link,text:t.text}]:inline(t.tokens,link)
      }
      case 'html':{
        if(/^<!--[\s\S]*?-->\s*$/.test(t.text))return []
        if(paired.has(t)){
          const {name,opening}=paired.get(t)
          if(opening){
            parents.push(style)
            style={...style,...formats[name]}
            if(name==='a'&&attr(t.text,'href'))Object.assign(style,{href:attr(t.text,'href'),color:'176394'})
          }
          else style=parents.pop()
          return name==='q'?[{...style,text:opening?'“':'”'}]:[]
        }
        if(/^<br\s*\/?>/i.test(t.text)) return [{text:'\n'}]
        const img=t.text.match(/^\s*<img\b[^>]+>\s*$/i)?.[0]
        if(!img) return [{...style,text:t.text}]
        const src=attr(img,'src')
        if(!src)return [{...style,text:t.text}]
        return [{...style,image:src,text:attr(img,'alt')||'',caption:attr(img,'title'),align:attr(img,'align'),width:Number(attr(img,'width'))}]
      }
      default:return t.tokens?inline(t.tokens,style):mathRuns(decode(t.text??t.raw).replace(/[ \t\r\n]+/g,' '),style)
    }
  })
}
// Keep Markdown parsing independent of platform-specific PDF and DOM APIs.
export function parse(source,warnings=new Set()){
  source=source.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').replaceAll('\0','\ufffd')
  const metadata=source.match(/^---[ \t]*\n([\w.-]+:[^\n]*\n(?:[^\n]*\n)*?)(?:---|\.\.\.)[ \t]*(?:\n|$)/)
  if(metadata?.index===0&&/^[\w.-]+:(?:\s|$)/.test(metadata[1])){
    source=source.slice(metadata[0].length)
    warnings.add('YAML metadata omitted from the PDF.')
  }
  const {tokens,notes}=tokenize(source,warnings)
  const blocks=[],used=new Set()
  // Track quote depth independently of list indentation.
  function visit(tokens,depth=0,quote=0,marker){
    for(let i=0;i<tokens.length;i++){
      const t=tokens[i]
      const base={depth,quote,marker}
      if(['space','checkbox','def','noteDefinition'].includes(t.type))continue
      if(t.type==='html'&&t.block){
        const raw=t.text.replace(/<!--[\s\S]*?-->/g,'').trim()
        if(!raw)continue
        if(/^<hr\s*\/?>$/i.test(raw)){blocks.push({...base,kind:'rule'});continue}
        const heading=raw.match(/^<h([1-6])(?:\s[^>]*)?>([\s\S]*?)<\/h\1>$/i)
        const pre=raw.match(/^<pre>(?:<code(?:\s[^>]*)?>)?([\s\S]*?)(?:<\/code>)?<\/pre>$/i)
        if(heading)Object.assign(t,{type:'heading',depth:Number(heading[1]),tokens:marked.Lexer.lexInline(heading[2])})
        else if(pre)Object.assign(t,{type:'code',text:decode(pre[1])})
        else if(/^<\/?(?:p|div|details|summary|figure|figcaption|section|article|center|img)\b/i.test(raw)){
          const content=raw.replace(/<\/?(?:p|div|details|section|article|figure|center)\b[^>]*>/gi,'\n').trim()
          if(!content)continue
          t.tokens=marked.Lexer.lexInline(content)
          base.align=attr(raw.split('>')[0],'align')
        }else t.text=raw
      }
      if(t.type==='list'){
        t.items.forEach((item,index)=>{
          const bullet=item.task?(item.checked?'[x]':'[ ]'):t.ordered?(t.start+index)+'.':'•'
          const start=blocks.length
          visit(item.tokens,depth+1,quote,bullet)
          if(blocks.length===start||blocks[start].depth>depth+1){
            blocks.splice(start,0,{kind:'text',depth:depth+1,quote,marker:bullet,runs:[]})
          }
        })
      }else if(t.type==='blockquote'){
        const pattern=/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\][^\S\n]*(?:\n|$)/i
        const match=t.text.match(pattern)
        if(!match){visit(t.tokens,depth,quote+1,marker);marker=undefined;continue}
        // Retain already resolved reference links when removing the alert marker.
        let body=t.tokens.slice()
        const first=body[0]
        if(first?.tokens?.[0]?.type==='text'){
          const [prefix,...rest]=first.tokens
          const text=prefix.text.replace(pattern,'')
          if(!text&&rest[0]?.type==='br')rest.shift()
          if(text||rest.length)body[0]={...first,tokens:[{...prefix,text},...rest]}
          else body.shift()
        }
        // Accept an empty unquoted line between a marker and its quoted body.
        const j=i+(tokens[i+1]?.type==='space'?2:1)
        if(!body.length&&tokens[j]?.type==='blockquote'&&!pattern.test(tokens[j].text)){
          body=tokens[j].tokens
          i=j
        }
        const start=blocks.length
        visit(body,depth,quote+1)
        const content=blocks.splice(start)
        const paragraphs=[]
        while(content[0]?.kind==='text'&&content[0].depth===depth){
          paragraphs.push(content.shift().runs)
        }
        blocks.push({...base,kind:'callout',type:match[1].toUpperCase(),paragraphs},...content)
      }
      else if(t.type==='hr')blocks.push({...base,kind:'rule'})
      else if(t.type==='table')blocks.push({...base,kind:'table',align:t.align,rows:[t.header,...t.rows].map(row=>row.map(cell=>inline(cell.tokens)))})
      else if(t.type==='code'){
        const lang=(t.lang||'').split(/\s/)[0].toLowerCase()
        if(['mermaid','plantuml','graphviz','math'].includes(lang))warnings.add(lang+' block shown as source.')
        blocks.push({...base,kind:'code',runs:highlight(t.text.replaceAll('\t','    '),lang)})
      }
      else if(t.type==='heading'){
        const runs=inline(t.tokens)
        const tail=runs.at(-1)
        const custom=t.tokens.at(-1)?.type==='text'&&tail?.text.match(/\s+\{#([\p{L}\p{N}_-]+)\}\s*$/u)
        if(custom)tail.text=tail.text.slice(0,custom.index)
        const label=runs.map(r=>r.text).join('').trim()||'Untitled'
        const slug=custom?.[1]||label.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu,'').replace(/\s/g,'-')
        let id=slug,count=0
        while(used.has(id))id=slug+'-'+(++count)
        used.add(id)
        blocks.push({...base,kind:'heading',level:t.depth,label,id,runs})
      }else{
        let runs=[]
        // A figure interrupts a paragraph and consumes its list marker once.
        function flush(){
          if(runs.some(r=>r.text.trim())){
            blocks.push({...base,kind:'text',runs})
            base.marker=undefined
          }
          runs=[]
        }
        for(const r of inline(t.tokens||[t])){
          if(r.image!==undefined){
            flush()
            blocks.push({...base,kind:'image',...r,align:r.align||base.align})
            base.marker=undefined
          }
          else runs.push(r)
        }
        flush()
      }
      marker=undefined
    }
  }
  visit(tokens)
  if(notes.length){
    blocks.push({kind:'rule',depth:0})
    for(const note of notes){
      const start=blocks.length
      visit([{type:'paragraph',tokens:note.tokens}],1,0,'['+note.number+']')
      if(start===blocks.length)blocks.push({kind:'text',depth:1,marker:'['+note.number+']',runs:[]})
      blocks[start].anchor='fn:'+note.number
    }
  }
  return blocks
}
