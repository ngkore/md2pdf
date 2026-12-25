// Lay out the contents before creating body pages so PDF destinations stay stable.
export function contents(headings,wrap,width,capacity){
  const gap=22,available=capacity-49
  // Keep normal entries together and split only headings taller than a column.
  function layout(cols,size){
    const col=(width-gap*(cols-1))/cols
    const lead=size*1.4,padding=size*.55
    const maxLines=Math.floor((available-padding)/lead)
    const entries=[]
    let column=0,offset=0
    for(const [index,h] of headings.entries()){
      const indent=(h.level-1)*size*.95
      const area=col-indent-32
      const lines=wrap([{text:h.label}],size,area)
      for(let start=0;start<lines.length;start+=maxLines){
        const part=lines.slice(start,start+maxLines)
        const height=part.length*lead+padding
        if(offset+height>available){column++;offset=0}
        entries.push({index,page:Math.floor(column/cols),left:(column%cols)*(col+gap),
          offset,indent,area,lines:part})
        offset+=height
      }
    }
    return {entries,size,col,lead,count:Math.floor(column/cols)+1}
  }
  // Prefer readable type over squeezing every entry onto page two.
  let best
  for(const [cols,size] of [[1,11],[2,11],[1,10],[2,10]]){
    const result=layout(cols,size)
    if(result.count===1)return result
    if(!best||result.count<best.count)best=result
  }
  return best
}
