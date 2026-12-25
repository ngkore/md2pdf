// A small, lossless subset for science notes. Leave unsupported TeX intact.
const symbols={alpha:'α',beta:'β',gamma:'γ',delta:'δ',pi:'π',theta:'θ',mu:'μ',sigma:'σ',omega:'ω',Delta:'Δ',Omega:'Ω',times:'×',cdot:'·',pm:'±',le:'≤',ge:'≥',approx:'≈',infty:'∞',rightarrow:'→'}
export function mathRuns(text,style){
  const out=[]
  let pos=0
  for(const match of text.matchAll(/([$]{1,2})([^$]+?)\1/g)){
    let expr=match[2].trim()
    if(!expr||!/[=^_\\]|^[a-zA-Z]$/.test(expr))continue
    expr=expr.replace(/\\([a-zA-Z]+)/g,(all,k)=>symbols[k]||all)
    if(/\\|(?<![_^])\{/.test(expr)) continue
    const parts=expr.split(/([_^](?:\{[^{}]+\}|[\w+-]))/g)
    if(parts.some((p,i)=>!(i%2)&&/[{}_^]/.test(p)))continue
    if(match.index>pos)out.push({...style,text:text.slice(pos,match.index)})
    parts.forEach((v,i)=>{
      if(!v)return
      if(i%2)out.push({...style,text:v.slice(1).replace(/[{}]/g,''),script:v[0]==='^'?1:-1})
      else out.push({...style,text:v,italic:true})
    })
    pos=match.index+match[0].length
  }
  if(pos<text.length)out.push({...style,text:text.slice(pos)})
  return out
}
