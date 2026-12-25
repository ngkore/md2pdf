import {readFileSync} from 'node:fs'
import {generate} from '../src/pdf.js'
import {fontData} from './sample.js'
import {PDFDocument} from 'pdf-lib'

// Reopen each generated PDF independently, including examples without headings.
let count=0,warnings=0
for(const {example,markdown} of JSON.parse(readFileSync(0,'utf8'))){
  try{
    const result=await generate({source:markdown,title:'Example '+example,path:'test.md',assets:new Map()},fontData)
    const doc=await PDFDocument.load(result.bytes)
    if(doc.getPageCount()<3)throw Error('Missing page')
    if(result.warnings.length)warnings++
    count++
  }catch(error){
    throw new Error('Example '+example+' failed',{cause:error})
  }
}
console.log(count,'PDFs reopened,',warnings,'with warnings')
