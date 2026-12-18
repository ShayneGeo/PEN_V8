#!/usr/bin/env python3
"""PEN optional data preparation CLI. Network requests run on the user's machine."""
import argparse, csv, json, pathlib, sys
import requests

FEMS='https://fems.fs2c.usda.gov/api/ext-climatology/'

def write(rows, out):
    if not rows: raise RuntimeError('No rows returned; no file written.')
    cols=list(dict.fromkeys(k for r in rows for k in r))
    with open(out,'w',newline='',encoding='utf-8') as f:
        w=csv.DictWriter(f,fieldnames=cols);w.writeheader();w.writerows(rows)
    print(f'{len(rows):,} records -> {out}')

def stations(a):
    text=(pathlib.Path(__file__).resolve().parents[1]/'station-catalog.js').read_text()
    raw=json.loads(text.split('export const FEE_STATIONS=',1)[1].strip().rstrip(';'))
    write([{'station_id':s['id'],'name':s['name'],'latitude':s['lat'],'longitude':s['lon']} for s in raw],a.out)

def nfdrs(a):
    # Use the same acquisition/normalization code as the website, not a second API implementation.
    import subprocess
    script=pathlib.Path(__file__).with_name('download_weather.mjs')
    subprocess.run(['node',str(script),a.ids,a.models,a.start,a.end,a.out],check=True)

def geo(a):
    import geopandas as gpd
    path=a.input
    if path.lower().endswith('.zip'):
        import tempfile,zipfile
        with tempfile.TemporaryDirectory() as tmp:
            with zipfile.ZipFile(path) as z:
                # Extract only shapefile sidecars, using basename to prevent traversal.
                for n in z.namelist():
                    if pathlib.Path(n).suffix.lower() in {'.shp','.dbf','.shx','.prj','.cpg'}:
                        pathlib.Path(tmp,pathlib.Path(n).name).write_bytes(z.read(n))
            shapes=list(pathlib.Path(tmp).glob('*.shp'))
            if len(shapes)!=1:raise ValueError('ZIP must contain exactly one shapefile.')
            g=gpd.read_file(shapes[0])
    else:g=gpd.read_file(path,layer=a.layer) if a.layer else gpd.read_file(path)
    if g.crs is None:raise ValueError('Input CRS missing; define it before converting.')
    g=g.to_crs(4326)
    if a.name:
        if a.name not in g:raise ValueError('Name field not found.')
        g=g.rename(columns={a.name:'name'})
    g.to_file(a.out,driver='GeoJSON');print(f'{len(g)} features -> {a.out}')

def events(a):
    import geopandas as gpd
    import pandas as pd
    g=gpd.read_file(a.input,layer=a.layer) if a.layer else gpd.read_file(a.input)
    if g.crs is None:raise ValueError('Input CRS missing.')
    g=g.to_crs(4326)
    if not g.geometry.geom_type.eq('Point').all():raise ValueError('Expected fire occurrence point geometry.')
    if a.boundary:
        b=gpd.read_file(a.boundary).to_crs(4326);g=g[g.geometry.intersects(b.geometry.union_all())]
    out=pd.DataFrame(g.drop(columns=g.geometry.name));out['latitude']=g.geometry.y;out['longitude']=g.geometry.x;out.to_csv(a.out,index=False);print(f'{len(out)} records -> {a.out}')

def main():
    p=argparse.ArgumentParser(description=__doc__);sub=p.add_subparsers(dest='cmd',required=True)
    s=sub.add_parser('stations');s.add_argument('--out',default='stations.csv');s.set_defaults(fn=stations)
    s=sub.add_parser('nfdrs');s.add_argument('--ids',required=True);s.add_argument('--models',default='Y');s.add_argument('--start',required=True);s.add_argument('--end',required=True);s.add_argument('--out',default='weather.csv');s.set_defaults(fn=nfdrs)
    s=sub.add_parser('geo');s.add_argument('input');s.add_argument('--layer');s.add_argument('--name');s.add_argument('--out',default='boundary.geojson');s.set_defaults(fn=geo)
    s=sub.add_parser('events');s.add_argument('input');s.add_argument('--layer');s.add_argument('--boundary');s.add_argument('--out',default='fires.csv');s.set_defaults(fn=events)
    a=p.parse_args();a.fn(a)
if __name__=='__main__':
    try:main()
    except Exception as e:sys.exit(f'PEN preparation error: {e}')
