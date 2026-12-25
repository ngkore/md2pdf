import {build} from 'esbuild'
import {cpSync, mkdirSync, readdirSync, copyFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import JSZip from 'jszip'
import {readFileSync} from 'node:fs'

mkdirSync('dist',{recursive:true})
for (const path of ['index.html','style.css','samples']) cpSync(path,'dist/'+path,{recursive:true})
for (const file of ['pdf.min.mjs','pdf.worker.min.mjs']) copyFileSync('node_modules/pdfjs-dist/build/'+file,'dist/'+file)
for(const [target,face] of Object.entries({regular:'ABeeZee-Regular',italic:'ABeeZee-Italic',mono:'DejaVuSansMono'})){
  copyFileSync('fonts/'+face+'.ttf','dist/'+target+'.ttf')
}
const notices=['prismjs','pdfjs-dist','marked','jszip','pdf-lib'].map(pkg=>{
  const dir='node_modules/'+pkg
  const name=readdirSync(dir).find(n=>/^license/i.test(n))
  return pkg+'\n'+readFileSync(join(dir,name),'utf8')
})
for(const file of ['OFL.txt','DejaVu-LICENSE.txt']) notices.push(readFileSync('fonts/'+file,'utf8'))
const licenses=notices.join('\n\n')
writeFileSync('dist/notices.txt',licenses)
const zip=new JSZip()
for(const name of ['Orbital Mechanics.md','images/orbits.svg','images/velocity.png']) zip.file(name,readFileSync('samples/'+name))
writeFileSync('dist/example.zip',await zip.generateAsync({type:'nodebuffer'}))
await build({entryPoints:['src/app.js'],bundle:true,format:'esm',outfile:'dist/app.js',minify:true,legalComments:'eof',target:'es2022'})
// An additional single file for opening from disk with no web server.
const b64=name=>readFileSync('dist/'+name).toString('base64')
const assets=Object.fromEntries(['regular.ttf','italic.ttf','mono.ttf','example.zip','pdf.min.mjs','pdf.worker.min.mjs'].map(n=>[n,b64(n)]))
const boot=`
const local={}
for(const [key,val] of Object.entries(${JSON.stringify(assets)})){
  local[key]=Uint8Array.from(atob(val),c=>c.charCodeAt(0))
}
for(const [name,file] of [['viewer','pdf.min.mjs'],['worker','pdf.worker.min.mjs']]){
  local[name]=URL.createObjectURL(new Blob([local[file]],{type:'text/javascript'}))
}
globalThis.portable=local
document.querySelector('dialog a').href=URL.createObjectURL(new Blob([local['example.zip']],{type:'application/zip'}))
`
// Give the header mark a light edge so it stays visible on dark browser tabs.
const template=readFileSync('index.html','utf8')
const mark=template.match(/<svg class="logo"[^>]*>([\s\S]*?)<\/svg>/)[1]
const icon='<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 44 44"><circle cx="20" cy="20" r="22" fill="white"/>'+mark+'</svg>'
writeFileSync('dist/favicon.svg',icon)

// Embed UI assets for the offline file so it also works outside dist.
const css=readFileSync('style.css','utf8').replace(/\.\/(regular|italic)\.ttf/g,(_,face)=>'data:font/ttf;base64,'+b64(face+'.ttf'))
const html=template
  .replace('./favicon.svg','data:image/svg+xml;base64,'+b64('favicon.svg'))
  .replace('<a href="./example.zip"',()=>'<details><summary>Third-party licenses</summary><pre style="white-space:pre-wrap">'+licenses.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</pre></details><a href="./example.zip"')
  .replace('<link rel="stylesheet" href="./style.css">',()=>'<style>'+css+'</style>')
  .replace('<script type="module" src="./app.js"></script>','')
  .replace("default-src 'self';","default-src 'self'; script-src 'unsafe-inline' blob:;")
  .replace('</body>',()=>'<script type="module">'+boot+';\n'+readFileSync('dist/app.js','utf8').replace(/<\/script/gi,'<\\/script')+'\n</script></body>')
writeFileSync('dist/md2pdf.html',html)
