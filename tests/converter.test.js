import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {PDFDocument,PDFName} from 'pdf-lib'
import {example,decode,fontData} from './sample.js'
import {generate} from '../src/pdf.js'
import {parse} from '../src/parse.js'
import {collect,lookup} from '../src/assets.js'
import JSZip from 'jszip'

test('all headings have matching TOC destinations and PDF outlines',async()=>{
  const result=await generate(example,fontData,decode)
  assert.ok(result.pages>=7)
  assert.deepEqual(result.warnings,[])
  const pdf=await PDFDocument.load(result.bytes)
  assert.ok(pdf.catalog.has(PDFName.of('Outlines')))
  assert.equal(pdf.getCreator(),'md2pdf')
  const annotations=pdf.getPage(1).node.Annots()
  assert.equal(annotations.size(),result.headings.length)
  assert.equal(result.headings[0].number,3)
  result.headings.forEach(({number},i)=>{
    const dest=annotations.lookup(i).lookup(PDFName.of('Dest'))
    assert.equal(dest.get(0),pdf.getPage(number-1).ref)
  })
})
test('relative ZIP paths, percent encoding, duplicate names and remote references',async()=>{
  const z=new JSZip()
  z.file('a/text/my-notes.md','# Notes')
  z.file('a/img/one two.png','first')
  z.file('b/one two.png','second')
  const input=await collect([new File([await z.generateAsync({type:'uint8array',compression:'DEFLATE'})],'notes.zip')])
  assert.equal(input.title,'my notes')
  assert.equal(await lookup(input,'../img/one%20two.png')[1].text(),'first')
  assert.equal(lookup(input,'one%20two.png'),undefined)
  assert.equal(lookup(example,'https://example.com/velocity.png'),undefined)
  assert.ok(lookup(example,'different/velocity.png'))
})
test('invalid inputs',async()=>{
  for(const name of ['bad.exe','corrupt.zip','empty.md','photo.jpg'])await assert.rejects(collect([new File([],name)]))
  await assert.rejects(collect([new File(['a'],'one.md'),new File(['b'],'two.md')]),/just one/)
})
test('missing figure is reported and does not break Letter output',async()=>{
  const result=await generate({...example,paper:'Letter',source:await readFile('samples/Edge-cases.md','utf8')},fontData,decode)
  assert.match(result.warnings.join(' '),/missing.png/)
  const pdf=await PDFDocument.load(result.bytes)
  assert.deepEqual(pdf.getPage(0).getSize(),{width:612,height:792})
  assert.equal(pdf.getPageCount(),3)
})
test('nested lists, tasks, duplicate slugs, literal HTML and whitespace',()=>{
  const b=parse('# Hi\n\n# Hi\n\n- [x] A\n  - B\n\n    \n\n```js\n  const n = 3;\n```\n\n<script>alert(1)</script>')
  assert.equal(b[1].id,'hi-1')
  assert.equal(b[2].marker,'[x]')
  assert.equal(b[3].depth,2)
  assert.equal(b[4].runs.map(r=>r.text).join(''),'  const n = 3;')
  assert.match(b[5].runs[0].text,/script/)
})
test('long contents preserve every destination and start the body after the contents',async()=>{
  const source=Array.from({length:150},(_,i)=>'#'.repeat(i%6+1)+' Section '+i+' with a heading that wraps in a narrow column').join('\n\n')
  for(const paper of ['A4','Letter']){
    const result=await generate({...example,source,paper},fontData)
    assert.ok(result.bodyStart>3)
    assert.equal(result.headings[0].number,result.bodyStart)
    assert.deepEqual(result.warnings,[])
    const pdf=await PDFDocument.load(result.bytes)
    const pages=pdf.getPages().slice(1,result.bodyStart-1)
    const links=pages.flatMap(page=>page.node.Annots().asArray())
    assert.equal(links.length,150)
    links.forEach((ref,i)=>{
      const dest=pdf.context.lookup(ref).lookup(PDFName.of('Dest'))
      assert.equal(dest.get(0),pdf.getPage(result.headings[i].number-1).ref)
    })
  }
})
test('unheaded text keeps all three pages',async()=>{
  const result=await generate({...example,source:'Text'},fontData)
  assert.equal(result.pages,3)
})
test('basic mathematical scripts, literal unsupported TeX and images in tables',async()=>{
  const runs=parse('Energy $E = mc^2$ and $\\frac{1}{2}$')[0].runs
  assert.ok(runs.some(r=>r.script===1&&r.text==='2'))
  assert.match(runs.at(-1).text,/frac/)
  const result=await generate({...example,source:'| Figure | Item |\n| --- | --- |\n| ![plot](images/velocity.png) | ![missing](a.png) |'},fontData,decode)
  assert.equal(result.pages,3)
  assert.match(result.warnings.join(' '),/a.png/)
})
test('nested styles, paired tags, quotation marks, and literal inline code',()=>{
  const runs=parse('***Both*** <u>under **heavy**</u> <q>words</q> <mark>focus</mark> ~~old~~ `<u>word</u>` H<sub>2</sub>O x<sup>3</sup>')[0].runs
  const get=s=>runs.find(r=>r.text===s)
  assert.ok(get('Both').bold&&get('Both').italic)
  assert.ok(get('heavy').bold&&get('heavy').underline)
  assert.ok(get('focus').highlight&&get('old').strike)
  assert.ok(get('<u>word</u>').inline&&!get('<u>word</u>').underline)
  assert.equal(get('2').script,-1)
  assert.equal(get('3').script,1)
  assert.match(runs.map(r=>r.text).join(''),/“words”/)
})
test('all five alerts, optional blank lines, quote isolation and pagination',async()=>{
  const names=['NOTE','TIP','IMPORTANT','WARNING','CAUTION']
  const source=names.map((n,i)=>'> [!'+n+']  \n'+(i%2?'':'\n')+'> **Some** text').join('\n\n')
  const blocks=parse(source+'\n\n> Ordinary quote\n\n> [!UNKNOWN]\n> kept')
  assert.deepEqual(blocks.slice(0,5).map(b=>b.type),names)
  assert.ok(blocks.slice(0,5).every(b=>b.paragraphs[0][0].bold))
  assert.ok(blocks[5].quote&&blocks[6].quote)
  assert.match(blocks[6].runs[0].text,/UNKNOWN/)
  const pdf=await generate({...example,source:'> [!TIP]\n> '+('long words '.repeat(1300))},fontData)
  assert.ok(pdf.pages>4)
})

test('inline code keeps its padding and text inside narrow lines',async()=>{
  const {typeset}=await import('../src/text.js')
  const doc=await PDFDocument.create()
  const face=await doc.embedFont('Helvetica')
  const {wrap}=typeset([face,face,face],[],new Set())
  const text='project.config.json'
  const runs=parse('Open `project.config.json` now.')[0].runs
  const lines=wrap(runs,11,115)
  const boxes=lines.flatMap(line=>line.pieces).filter(p=>p.fragment)
  assert.equal(boxes.length,1)
  assert.ok(boxes[0].width>boxes[0].fragment.width)
  const narrow=wrap(runs,11,42)
  assert.ok(narrow.every(line=>line.width<=42))
  const parts=narrow.flatMap(line=>line.pieces).filter(p=>p.fragment)
  assert.ok(parts.length>1)
  assert.equal(parts.flatMap(p=>p.fragment.pieces.map(c=>c.text)).join(''),text)
})
