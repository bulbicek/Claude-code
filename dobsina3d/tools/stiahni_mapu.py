"""Stiahne výrez Overture Maps okolo Dobšinej. Použitie: python stiahni_mapu.py <priečinok> téma/typ ..."""
import sys,json,time,os,certifi
from concurrent.futures import ThreadPoolExecutor
import pyarrow.fs as fs, pyarrow.parquet as pq, pyarrow.compute as pc, pyarrow as pa
from shapely import wkb
from shapely.geometry import mapping
X0,Y0,X1,Y1=20.32,48.79,20.42,48.85
REL="overturemaps-us-west-2/release/2026-12-16.0/"
s3=fs.S3FileSystem(anonymous=True,region="us-west-2",tls_ca_file_path=os.environ.get("SSL_CERT_FILE") or certifi.where(),connect_timeout=30,request_timeout=60)
def one(path):
    for a in range(4):
        try:
            f=pq.ParquetFile(s3.open_input_file(path)); break
        except Exception as e:
            err=e; time.sleep(1+a)
    else: raise err
    md=f.metadata; idx={md.schema.column(i).path:i for i in range(md.num_columns)}
    ix=[idx['bbox.'+k] for k in('xmin','xmax','ymin','ymax')]
    rg=[]
    for g in range(md.num_row_groups):
        r=md.row_group(g); st=[r.column(i).statistics for i in ix]
        if st[0].min<=X1 and st[1].max>=X0 and st[2].min<=Y1 and st[3].max>=Y0: rg.append(g)
    if not rg: return None
    t=f.read_row_groups(rg); b=t['bbox'].combine_chunks()
    m=pc.and_(pc.and_(pc.less_equal(b.field('xmin'),X1),pc.greater_equal(b.field('xmax'),X0)),pc.and_(pc.less_equal(b.field('ymin'),Y1),pc.greater_equal(b.field('ymax'),Y0)))
    return t.filter(m)
for spec in sys.argv[2:]:
    th,ty=spec.split('/'); t0=time.time()
    files=[i.path for i in s3.get_file_info(fs.FileSelector(f"{REL}theme={th}/type={ty}"))]
    with ThreadPoolExecutor(24) as ex: ts=[t for t in ex.map(one,files) if t is not None and t.num_rows]
    out=[]
    for t in ts:
        for r in t.to_pylist():
            g=mapping(wkb.loads(r.pop('geometry'))); r.pop('bbox'); out.append(dict(geometry=g,**r))
    json.dump(out,open(f"{sys.argv[1]}/{ty}.json","w"),default=str); print(ty,len(files),len(out),round(time.time()-t0),flush=True)
