import glob, os, re, subprocess, gzip, base64, hashlib
h=open('src/page.html').read(); js='\n'.join(open(f).read() for f in sorted(glob.glob('src/*.js')))
os.makedirs('dist',exist_ok=True); full=h.replace('/*GAME*/',js); open('dist/index.html','w').write(full)
import sys
if 'cf' in sys.argv:   # Fassung für den eigenen Server: alles von der eigenen Domain, verkleinert
    c=full; c=re.sub(r'<link rel="preconnect"[^>]*>\n','',c); c=re.sub(r'<link rel="stylesheet" href="https://fonts[^>]*>','<link rel="stylesheet" href="/fonts.css">\n<meta name="description" content="Weltenwürfel: Weiche Horden aus, würfle deine Werte mit dem W20 und besiege den Riesenwürfel, der die Welten würfelt.">',c)
    c=re.sub(r'<script src="https://cdnjs[^>]*></script>\n<script>window.THREE[^\n]*\n','<script src="/three.js"></script>\n',c); assert 'cdnjs' not in c and 'googleapis' not in c and 'jsdelivr' not in c
    i=c.rindex("<script>\n'use strict';"); j=c.rindex('</script>'); open('/tmp/a.js','w').write(c[i+8:j]); subprocess.run(os.environ.get('TERSER','npx terser').split()+['/tmp/a.js','-c','passes=2','-m','-o','/tmp/a.min.js'],check=True)
    c=c[:i]+'<script>'+open('/tmp/a.min.js').read()+c[j:]; open('dist/cf.html','w').write(c); b=base64.b64encode(gzip.compress(c.encode(),9,mtime=0)).decode(); os.makedirs('up',exist_ok=True); [os.remove(f) for f in glob.glob('up/*')]
    n=60000; parts=[b[k:k+n] for k in range(0,len(b),n)]
    for k,x in enumerate(parts): open(f'up/{k}.txt','w').write(x); print(k,len(x),hashlib.sha256(x.encode()).hexdigest())
print(len(full))
