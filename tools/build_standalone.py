from pathlib import Path
import re,json
p=Path(__file__).resolve().parents[1]
def module(name, path):
    s=(p/path).read_text();s=re.sub(r'^import .*?;\n','',s,flags=re.M);names=re.findall(r'^export (?:async )?(?:const|function) (\w+)',s,re.M);s=re.sub(r'^export ','',s,flags=re.M);return 'const '+name+'=(()=>{\n'+s+'\nreturn {'+','.join(names)+'};})();\n'
app=(p/'app.js').read_text();app=re.sub(r'^import .*?;\n','',app,flags=re.M);app=app.replace("await fetchJSON('./data/proposed_fdra.geojson')",'('+ (p/'data/proposed_fdra.geojson').read_text()+')');cat=(p/'station-catalog.js').read_text().replace('export const','const',1)
html=(p/'index.html').read_text().replace('<link rel="stylesheet" href="style.css">','<style>'+ (p/'style.css').read_text()+'</style>');src='const PEN_EXAMPLES='+json.dumps({n:(p/'data/templates'/n).read_text(encoding='utf-8-sig') for n in ['fires_example.csv','heat_example.csv','growth.csv']})+';\n'+cat+'\n'+module('E','engine.js')+module('A','acquire.js')+app;html=re.sub(r'<script type="module" src="app.js"></script>',lambda _: '<script>\n'+src.replace('</script','<\\/script')+'\n</script>',html);assert 'const A=(()=>{' in html and 'src="app.js"' not in html; (p/'OpenFD_V8_Standalone.html').write_text(html)
