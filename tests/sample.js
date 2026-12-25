import {readFile,writeFile} from 'node:fs/promises'
import {generate} from '../src/pdf.js'
import {collect} from '../src/assets.js'
import sharp from 'sharp'
export const fontData=await Promise.all(['regular','italic','mono'].map(f=>readFile('dist/'+f+'.ttf')))
export async function decode(name,blob){
  const source=sharp(Buffer.from(await blob.arrayBuffer()))
  const {width,height}=await source.metadata()
  return {bytes:await source.png().toBuffer(),width,height}
}
export const example=await collect([new File([await readFile('dist/example.zip')],'example.zip')])
if(import.meta.main){
  const result=await generate(example,fontData,decode)
  console.log(result.headings,result.warnings)
  await writeFile('samples/Orbital-Mechanics.pdf',result.bytes)
  const source=await readFile('samples/Formatting.md','utf8')
  const formatting=await generate({...example,title:'Markdown formatting',path:'Formatting.md',source},fontData,decode)
  if(formatting.warnings.length)throw Error(formatting.warnings.join('\n'))
  await writeFile('samples/Formatting.pdf',formatting.bytes)
}
