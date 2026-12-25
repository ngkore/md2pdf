import {Marked} from 'marked'

// Recognize notes only at Markdown block boundaries, never inside a code fence.
const definition={
  name:'noteDefinition',level:'block',
  tokenizer(src){
    const match=/^ {0,3}\[\^([^\]\s]+)\]:[ \t]*([^\n]*(?:\n(?: {4}|\t)[^\n]*)*)(?:\n|$)/.exec(src)
    if(!match)return
    const text=match[2].replace(/\n(?: {4}|\t)/g,'\n')
    return {type:'noteDefinition',raw:match[0],key:match[1],tokens:this.lexer.inline(text)}
  }
}
const reference={
  name:'noteReference',level:'inline',
  tokenizer(src){
    const match=/^\[\^([^\]\s]+)\](?![(:])/.exec(src)
    if(match)return {type:'noteReference',raw:match[0],key:match[1]}
  }
}
const parser=new Marked({gfm:true,extensions:[definition,reference]})

// Number references in reading order and preserve unresolved references literally.
export function tokenize(source,warnings){
  const tokens=parser.lexer(source)
  const definitions=new Map(),notes=new Map()
  parser.walkTokens(tokens,t=>{
    if(t.type!=='noteDefinition')return
    if(definitions.has(t.key))warnings.add('Duplicate footnote: '+t.key)
    else definitions.set(t.key,t)
  })
  parser.walkTokens(tokens,t=>{
    if(t.type!=='noteReference')return
    if(!definitions.has(t.key)){
      warnings.add('Undefined footnote: '+t.key)
      return
    }
    if(!notes.has(t.key))notes.set(t.key,definitions.get(t.key))
    const note=notes.get(t.key)
    note.number??=notes.size
    t.number=note.number
  })
  for(const key of definitions.keys())if(!notes.has(key))warnings.add('Unused footnote: '+key)
  return {tokens,notes:[...notes.values()]}
}
