import {readFile} from 'node:fs/promises'
import {PDFDocument} from 'pdf-lib'
import {chromium} from 'playwright'
import {server} from '../server.mjs'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {pathToFileURL} from 'node:url'

const browser=await chromium.launch()
try{
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  for(const url of ['http://127.0.0.1:'+server.address().port+'/md2pdf/',pathToFileURL('dist/md2pdf.html').href]){
    const page=await browser.newPage()
    page.on('pageerror',console.error)
    page.on('console',m=>{if(m.type()==='error')console.error(m.text())})
    const external=[]
    page.on('request',req=>{if(/^https?:/.test(req.url())&&!req.url().startsWith('http://127.0.0.1:'))external.push(req.url())})
    await page.goto(url)
    assert.equal(await page.title(),'M2P')
    await page.locator('link[rel="icon"]').evaluate(async link=>{
      const image=new Image()
      image.src=link.href
      await image.decode()
    })
    assert.ok(await page.evaluate(async()=>{
      const faces=await document.fonts.load('14px ABeeZee')
      const elements=document.querySelectorAll('.brand,button,input,select,option,dialog p,#raw,#pager')
      return faces.length>0&&[...elements].every(el=>getComputedStyle(el).fontFamily.startsWith('ABeeZee'))
    }))
    assert.equal((await page.innerText('.brand')).trim(),'M2P')
    const field=await page.locator('#paper').boundingBox()
    const arrow=await page.locator('.paper-select svg').boundingBox()
    assert.ok(Math.abs(arrow.y+arrow.height/2-field.y-field.height/2)<1)
    assert.ok(field.x+field.width-arrow.x-arrow.width>=12)
    await page.waitForSelector('[data-page="3"] canvas')
    assert.equal(await page.locator('#alert').textContent(),'')
    await page.click('#prev')
    await page.click('[data-page="2"] a')
    assert.equal(await page.innerText('#current'),'3')
    const longSource='# Section\n\n'.repeat(150)
    await page.setInputFiles('#files',{name:'long.md',mimeType:'text/markdown',buffer:Buffer.from(longSource)})
    await page.waitForFunction(()=>Number(document.getElementById('current').textContent)>3)
    const firstBody=Number(await page.innerText('#current'))
    await page.click('#prev')
    await page.click('[data-page="'+(firstBody-1)+'"] a')
    await page.waitForFunction(n=>Number(document.getElementById('current').textContent)>=n,firstBody)
    await page.setInputFiles('#files','samples/Edge-cases.md')
    await page.waitForSelector('#alert:visible')
    assert.match(await page.innerText('#alert'),/missing.png/)
    await page.setInputFiles('#files','dist/example.zip')
    await page.waitForSelector('[data-page="3"] canvas')
    await page.fill('#title','New cover')
    const download=page.waitForEvent('download')
    await page.click('#save')
    const saved=await download
    assert.equal(saved.suggestedFilename(),'New cover.pdf')
    const doc=await PDFDocument.load(await readFile(await saved.path()))
    assert.equal(doc.getCreator(),'md2pdf')
    assert.equal(doc.getTitle(),'New cover')
    assert.ok(doc.getPageCount()>=8)
    await page.click('#source')
    assert.match(await page.innerText('#raw'),/Orbital Mechanics/)
    assert.deepEqual(external,[])
    await page.close()
  }
}finally{server.close();await browser.close()}
