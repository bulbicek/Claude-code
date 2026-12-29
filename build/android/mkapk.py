# python3 mkapk.py <zdroj.html> <vystup assets/index.html>: offline verzia pre APK (pisma a Three.js vlozene)
import sys,re,os
D=os.path.dirname(os.path.abspath(__file__));B=os.path.dirname(D)
s=open(sys.argv[1]).read();s=re.sub(r'<link rel="(?:preconnect|stylesheet)"[^>]*>\n','',s)
s=s.replace('<!--THREEJS-->','<script>'+open(B+'/three.min.js').read()+'</script><script>'+open(B+'/three-post.js').read()+'</script>',1)
s=s.replace('<div id="app">','</head><body><div id="app">',1)
assert 'fonts.googleapis' not in s
open(sys.argv[2],'w').write(open(D+'/prefix-fonty.html').read()+s)
