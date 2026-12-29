# square badge: the title spelled by lit windows of a panel block, Riť rising behind its roof
def logo(size=96,ids='lg'):
    o=[];R=lambda x,y,w,h,f,e='':o.append(f'<rect x="{x:g}" y="{y:g}" width="{w:g}" height="{h:g}" fill="{f}"{e}/>')
    o.append(f'<svg viewBox="0 0 120 120" width="{size}" height="{size}" aria-hidden="true" shape-rendering="geometricPrecision"><defs>'
      f'<radialGradient id="{ids}P" cx=".36" cy=".26" r=".85"><stop offset="0" stop-color="#ffd2cf"/><stop offset=".38" stop-color="#f79aa0"/><stop offset=".8" stop-color="#d9606f"/><stop offset="1" stop-color="#a83a50"/></radialGradient>'
      f'<linearGradient id="{ids}W" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0a8"/><stop offset="1" stop-color="#ffb92e"/></linearGradient>'
      f'<linearGradient id="{ids}D" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#40587a"/><stop offset=".5" stop-color="#22314a"/><stop offset="1" stop-color="#182438"/></linearGradient>'
      f'<clipPath id="{ids}C"><rect x="6" y="6" width="108" height="60"/></clipPath></defs>')
    R(0,0,120,120,'#0f1218');R(2,2,116,116,'#efe8d6');R(4,4,112,112,'#0f1218')
    # flat dusk in hard bands
    for y,h,c in [(6,14,'#1b2c50'),(20,11,'#7a2f4a'),(31,10,'#c8472c'),(41,9,'#e0872a'),(50,14,'#f0bd4a')]:R(6,y,108,h,c)
    # neighbouring blocks
    for x,y,w in [(6,38,13),(101,33,13)]:
        R(x,y,w,30,'#1a1d2a')
        for i,j in ([(0,0),(1,1)] if x==6 else [(1,0),(2,1),(1,2)]):R(x+2+i*3.6,y+3+j*4,2,2.2,'#f0bd4a')
    # Riť
    g=[]
    o.append(f'<g clip-path="url(#{ids}C)"><path d="M60 21C52 11 29 13 25 34C22 50 32 62 46 62H74C88 62 98 50 95 34C91 13 68 11 60 21Z" fill="#0f1218" stroke="#0f1218" stroke-width="5" stroke-linejoin="round"/>'
      f'<path d="M60 21C52 11 29 13 25 34C22 50 32 62 46 62H60Z" fill="url(#{ids}P)"/><path d="M60 21C68 11 91 13 95 34C98 50 88 62 74 62H60Z" fill="url(#{ids}P)"/>'
      f'<path d="M60 21C58.500 32 58.500 46 60 62" stroke="#7c2338" stroke-width="2.600" fill="none"/><path d="M33 30C35 23 41 20 47 21" stroke="#fff" stroke-width="3" fill="none" opacity=".75"/></g>')
    # roof
    R(19,44,9,6,'#8d887c');R(19,44,9,1.4,'#c9c4b6');R(92,43,9,7,'#8d887c');R(92,43,9,1.4,'#c9c4b6')
    o.append('<path d="M12 38V27M8 29.500h8M9 32.500h6" stroke="#0f1218" stroke-width="1.500" fill="none"/>')
    x0,y0,cw,ch,nc,nr=10.5,52,9,5.62,11,8
    R(x0-3.5,y0-4.5,nc*cw+7,nr*ch+6.5,'#0f1218');R(x0-2,y0-3,nc*cw+4,3,'#efe8d6');R(x0-2,y0-.8,nc*cw+4,.8,'#8d887c')
    R(x0-2,y0,nc*cw+4,nr*ch,'#4a5162')
    L=set()
    for r,row in enumerate(['110','101','110','101','101']):
        for c,v in enumerate(row):
            if v=='1':L.add((1+c,3+r))
    for r in range(5):L.add((5,3+r))
    for c in range(3):L.add((7+c,3))
    for r in range(5):L.add((8,3+r))
    L|={(7,0),(9,0),(8,1)}
    for r in range(nr):
        for c in range(nc):
            x=x0+c*cw;y=y0+r*ch
            R(x+.25,y+.25,cw-.5,ch-.5,'#6b7384' if (r*3+c)%4 else '#626a7b')
            if (c,r) in L:
                R(x+.1,y+.1,cw-.2,ch-.2,'#7a3c08');R(x+.45,y+.45,cw-.9,ch-.9,f'url(#{ids}W)');R(x+cw/2-.25,y+.45,.5,ch-.9,'#d98a1c')
            else:
                R(x+1.7,y+1.35,cw-3.4,ch-2.7,'#1b2436');R(x+1.7,y+1.35,(cw-3.4)/2-.25,1,'#3d4f6e')
    # enamel plate
    R(6,99.5,108,14.5,'#b5281f');R(6,99.5,108,1,'#e2604f');R(6,113,108,1,'#7a150f')
    o.append('<text x="60" y="111" text-anchor="middle" textLength="99" lengthAdjust="spacingAndGlyphs" font-family="\'Barlow Condensed\',\'Arial Narrow\',\'Roboto Condensed\',sans-serif" font-weight="700" font-size="12.500" fill="#fff8e6">VERSUS PANELÁKY</text></svg>')
    return ''.join(o)
if __name__=='__main__':print(logo())
