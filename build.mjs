import {build} from 'esbuild'
import {existsSync,mkdirSync,readFileSync,writeFileSync,copyFileSync} from 'node:fs'
import {resolve} from 'node:path'
const demo=process.argv.includes('--demo')
const outdir=demo?'docs':'public'
const localLibrary=!demo&&existsSync('src/index.json')
const plugins=localLibrary?[{
  name:'local-library',
  setup(builder){
    builder.onResolve({filter:/review-demo\.json$/},()=>({path:resolve('src/index.json')}))
  }
}]:[]
const result=await build({
  entryPoints:['src/main.jsx'],outdir,bundle:true,format:'esm',minify:true,
  jsx:'automatic',target:'es2022',legalComments:'eof',plugins,
  splitting:demo,chunkNames:'[name]-[hash]',metafile:true,write:false,
  define:{PUBLIC_DEMO:JSON.stringify(demo)}
})
if(demo&&Object.keys(result.metafile.inputs).some(input=>input==='src/index.json'||input.startsWith('data/')))throw new Error('演示构建包含本地资料')
mkdirSync(outdir,{recursive:true})
for(const output of result.outputFiles)writeFileSync(output.path,output.contents)
if(demo){
  const html=readFileSync('public/index.html','utf8').replace('<head>',`<head><meta http-equiv="Content-Security-Policy" content="default-src 'self'; connect-src 'none'; img-src 'self' data:; frame-src 'self' about:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'none'">`).replace('<title>','<title>公开演示 · ')
  writeFileSync('docs/index.html',html)
  copyFileSync('public/icon.svg','docs/icon.svg')
}
