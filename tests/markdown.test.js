import test from 'node:test'
import assert from 'node:assert/strict'
import {PDFDocument,PDFName} from 'pdf-lib'
import {parse} from '../src/parse.js'
import {generate} from '../src/pdf.js'
import {example,fontData,decode} from './sample.js'

// Collect visible text independently of style boundaries.
const text=runs=>runs.map(r=>r.text).join('')

test('BOM, CRLF, metadata, Setext, ATX, custom IDs and horizontal rules',()=>{
  const warnings=new Set()
  const blocks=parse('\ufeff---\r\ntitle: Notes\r\n---\r\nOne\n===\n\nTwo\n---\n\n### Three {#custom}\n#### Four\n##### Five\n###### Six\n\n***',warnings)
  assert.deepEqual(blocks.slice(0,6).map(b=>b.level),[1,2,3,4,5,6])
  assert.equal(blocks[2].id,'custom')
  assert.equal(blocks[2].label,'Three')
  assert.equal(blocks.at(-1).kind,'rule')
  assert.equal(warnings.size,1)
  assert.equal(parse('---\n\nordinary text\n\n---').length,3)
})

test('character references, escaped punctuation, soft and hard breaks, verbatim spans',()=>{
  const [b]=parse('&copy; &#65; &#x42; &nbsp; \\*ok\\*\nnext  \nline\\\nend ``a`b &amp;``')
  assert.equal(text(b.runs),'© A B \u00a0 *ok* next\nline\nend a`b &amp;')
  assert.ok(b.runs.at(-1).inline)
})

test('full, collapsed and shortcut references, alerts and linked images',()=>{
  const blocks=parse('> [!NOTE]  \n> [read][ref] [ref][] [ref]\n\n[![plot][img]][ref]\n\n[ref]: https://example.org/?x=1&amp;y=2\n[img]: images/velocity.png "Graph"')
  assert.equal(blocks.length,2)
  const runs=blocks[0].paragraphs[0]
  assert.equal(text(runs),'read ref ref')
  assert.equal(runs.filter(r=>r.href===blocks[1].href).length,3)
  assert.equal(blocks[1].href,'https://example.org/?x=1&y=2')
  assert.equal(blocks[1].caption,'Graph')
})

test('nested quotes, numbered and empty items, task lists, indented and tilde code',()=>{
  const blocks=parse('> > nested\n\n99. first\n100.\n101. third\n\n- [x] yes\n  - [ ] later\n\nend\n\n    a\tb\n\n~~~extend\n&copy;\n~~~')
  assert.equal(blocks[0].quote,2)
  assert.deepEqual(blocks.filter(b=>b.marker).map(b=>b.marker),['99.','100.','101.','[x]','[ ]'])
  assert.deepEqual(blocks.filter(b=>b.kind==='code').map(b=>text(b.runs)),['a    b','&copy;'])
})

test('table alignment, escaped pipes, strikethrough and automatic links',()=>{
  const [b]=parse('| A | B | C |\n|:---|:---:|---:|\n| a\\|b | ~~old~~ | https://example.org |')
  assert.deepEqual(b.align,['left','center','right'])
  assert.equal(text(b.rows[1][0]),'a|b')
  assert.ok(b.rows[1][1][0].strike)
  assert.equal(b.rows[1][2][0].href,'https://example.org')
})

test('HTML comments, headings, aligned images, preformatted text and diagram fallback',()=>{
  const warnings=new Set()
  const blocks=parse('<!-- hidden -->\n\n<h2>Title</h2>\n\n<p align="right"><img src="pic.png" width=90></p>\n\n<pre><code>&lt;x&gt;</code></pre>\n\n~~~mermaid\nA-->B\n~~~',warnings)
  assert.equal(blocks.length,4)
  assert.equal(blocks[0].level,2)
  assert.equal(blocks[1].align,'right')
  assert.equal(blocks[1].width,90)
  assert.equal(text(blocks[2].runs),'<x>')
  assert.match([...warnings].join(),/mermaid/)
})

test('numbered notes, repeated links, same-file destinations and encoded PDF URLs',async()=>{
  const source='# Start {#top}\n\nSee[^n] twice[^n]. [Home](./test.md#top) [Site](https://example.org/é?a=1&amp;b=2)\n\n[^n]: **bold** note'
  const result=await generate({...example,path:'test.md',source},fontData,decode)
  assert.deepEqual(result.warnings,[])
  const pdf=await PDFDocument.load(result.bytes)
  const annotations=pdf.getPage(2).node.Annots().asArray().map(ref=>pdf.context.lookup(ref))
  const destinations=annotations.map(a=>a.get(PDFName.of('Dest'))).filter(Boolean)
  assert.equal(destinations.length,3)
  assert.equal(String(destinations[0]),String(destinations[1]))
  assert.notEqual(String(destinations[0]),String(destinations[2]))
  assert.match(String(annotations.at(-1)),/%C3%A9\?a=1&b=2/)
  const warnings=new Set()
  assert.equal(text(parse('missing[^x]\n\n[^a]: first\n\n[^a]: second',warnings)[0].runs),'missing[^x]')
  assert.equal(warnings.size,3)
})
