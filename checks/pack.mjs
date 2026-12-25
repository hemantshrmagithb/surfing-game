import {readFileSync,writeFileSync} from 'node:fs'
const read=path=>readFileSync(path,'utf8')
function data(path){
  const type={png:'image/png',wav:'audio/wav',woff2:'font/woff2',woff:'font/woff'}[path.split('.').pop()]
  return 'data:'+type+';base64,'+readFileSync('dist'+path).toString('base64')
}
let html=read('dist/index.html')
const js=read('dist'+html.match(/src="(.*?\.js)"/)[1])
const css=read('dist'+html.match(/href="(.*?\.css)"/)[1])
const audio=['surf','rush','splash'].map(name=>'<audio hidden id="'+name+'-clip" src="'+data('/'+name+'.wav')+'"></audio>').join('')
const credits=['three','@fontsource/barlow','@fontsource/barlow-condensed'].map(pkg=>read('node_modules/'+pkg+'/LICENSE')).join('\n')
html=html.replace(/[ \t]*<script type="module".*?<\/script>/,'')
  .replace(/<link rel="icon".*?>/,'')
  .replace(/<link rel="stylesheet".*?>/,()=>'<style>'+css+'</style>')
  .replace(/\/(?:assets\/[\w.-]+\.woff2?|railay\.png|krabi\.png)/g,data)
  .replace('</body>',()=>audio+'<script type="module">'+js.replace(/<\/script/gi,'<\\/script')+'</script></body>')
  .replace('</html>',()=>'<!--\n'+credits+'\n-->\n</html>')
writeFileSync('Krabi Surf.html',html)
