// Adapter for the bundled static TrueType faces. Use the same unkerned
// advance widths for line breaking, PDF text operators and the CID widths.
export function create(bytes){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  const u=p=>view.getUint16(p), signed=p=>view.getInt16(p), long=p=>view.getUint32(p)
  const tables={}
  for(let i=12;i<12+16*u(4);i+=16)
    tables[String.fromCharCode(...bytes.slice(i,i+4))]=long(i+8)
  const {head,hhea,hmtx,cmap,post,name}=tables
  const glyphs=new Map()
  const metrics=u(hhea+34)
  function add(cp,id){
    if(id) glyphs.set(cp,{id,advanceWidth:u(hmtx+4*Math.min(id,metrics-1)),codePoints:[cp]})
  }
  for(let i=cmap+4;i<cmap+4+8*u(cmap+2);i+=8){
    const t=cmap+long(i+4)
    if(u(t)!==4 || !(u(i)===0 || u(i)===3)) continue
    const n=u(t+6)/2
    for(let k=0;k<n;k++){
      const end=t+14+2*k,start=end+2*n+2,delta=start+2*n,off=delta+2*n
      for(let cp=u(start);cp<=u(end)&&cp<65535;cp++){
        const raw=u(off)?u(off+u(off)+2*(cp-u(start))):cp
        if(raw) add(cp,(raw+signed(delta))&65535)
      }
    }
    break
  }
  if(!glyphs.has(65)) throw Error('Unsupported font mapping')
  let postscriptName='DocumentFont'
  for(let i=name+6;i<name+6+12*u(name+2);i+=12){
    if(u(i+6)!==6) continue
    const p=name+u(name+4)+u(i+10)
    postscriptName=String.fromCharCode(...bytes.slice(p,p+u(i+8))).replace(/[^a-zA-Z0-9-]/g,'')
    break
  }
  const glyphForCodePoint=cp=>glyphs.get(cp)||glyphs.get(63)
  return {postscriptName,unitsPerEm:u(head+18),ascent:signed(hhea+4),descent:signed(hhea+6),
    bbox:{minX:signed(head+36),minY:signed(head+38),maxX:signed(head+40),maxY:signed(head+42)},
    italicAngle:signed(post+4),post:{isFixedPitch:long(post+12)},head:{macStyle:{italic:u(head+44)&2}},
    glyphForCodePoint,characterSet:[...glyphs.keys()],
    layout:text=>({glyphs:Array.from(text,c=>glyphForCodePoint(c.codePointAt(0)))})}
}
