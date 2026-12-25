import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {resolve,extname,sep} from 'node:path'
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.ttf':'font/ttf','.pdf':'application/pdf','.zip':'application/zip','.svg':'image/svg+xml','.png':'image/png','.md':'text/plain'}
export const server=createServer(async(req,res)=>{
  try{
    const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/(md2pdf\/)?/,'')
    const file=resolve('dist',path||'index.html')
    if(!file.startsWith(resolve('dist')+sep)) throw Error()
    const bytes=await readFile(file)
    res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream'}).end(bytes)
  }catch{res.writeHead(404).end()}
})
if(import.meta.main) server.listen(4173,'127.0.0.1',()=>console.log('http://127.0.0.1:4173/md2pdf/'))
