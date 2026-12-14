import fs from 'node:fs';
import path from 'node:path';
const dist=path.resolve('dist');
let html=fs.readFileSync(path.join(dist,'index.html'),'utf8');
html=html.replace(/<script\b[^>]*src="([^"]+)"[^>]*><\/script>/g,(_,src)=>'<script type="module">'+fs.readFileSync(path.join(dist,src.replace(/^\//,'')),'utf8').replace(/<\/script/gi,'<\\/script')+'</script>');
html=html.replace(/<link\b[^>]*href="([^"]+\.css)"[^>]*>/g,(_,src)=>'<style>'+fs.readFileSync(path.join(dist,src.replace(/^\//,'')),'utf8').replace(/@import\s*url\([^)]*\);?/g,'')+'</style>');
fs.writeFileSync('Play Extraction.html',html);
console.log('Created Play Extraction.html — self-contained browser game.');
