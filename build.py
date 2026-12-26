from pathlib import Path
import json,re
def read(n):return Path(n).read_text(encoding='utf-8')
src="window.__ModuleLoader__.load({id:'dsh-plugin-surface-reaction',factory:require=>{\nconst SURFACE_SERVER="+json.dumps(read("server.py"))+";\n"
src+='const CINEB_SERVER='+json.dumps(read('cineb.py'))+';\nconst SCREEN_SERVER='+json.dumps(read('screen.py'))+';\n'
src+='const CALC_GUIDE='+json.dumps(json.loads(read('guide.json')),ensure_ascii=False)+';\n'
for n in ('core.js','advanced.js','guide.js','zip.js','example.js','panel.js','browser-entry.source.js'):
    src+=re.sub(r'^export ', '',read(n),flags=re.M)+'\n'
src+="return {name:'surface-reaction-client',inject,apply};\n},meta:()=>({})});\n"
Path('client.js').write_text(src,encoding='utf-8')
