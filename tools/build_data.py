import csv,collections,json,math,os,sys,zipfile,io
G=sys.argv[1]
def rd(n): return csv.DictReader(open(f'{G}/{n}',encoding='utf-8-sig'))
routes={r['route_id']:r for r in rd('routes.txt')}
REG={'1':'3010','2':'3020','4':'3040','6':'3060','4-6':'3046','12':'3120','14':'3140','17':'3170','19':'3190','23':'3230','24':'3240','41':'3410','42':'3420','47':'3470','49':'3490','50':'3500','51A':'3511','52':'3520','56':'3560','56A':'3561','59':'3590','61':'3610','62':'3620','62A':'3621','69':'3690','60':'3600'}
F=[k for k in routes if k.startswith('F')]
want=set(REG.values())|set(F)
trips=[t for t in rd('trips.txt') if t['route_id'] in want]
# shapes per route/direction: most common
cnt=collections.defaultdict(collections.Counter)
for t in trips: cnt[(t['route_id'],t['direction_id'])][t['shape_id']]+=1
pick={k:c.most_common(1)[0][0] for k,c in cnt.items()}
need=set(pick.values())
pts=collections.defaultdict(list)
for r in rd('shapes.txt'):
    if r['shape_id'] in need: pts[r['shape_id']].append((int(r['shape_pt_sequence']),float(r['shape_pt_lat']),float(r['shape_pt_lon'])))
def rdp(P,eps):
    if len(P)<3: return P
    a,b=P[0],P[-1]
    ky=111320; kx=111320*math.cos(math.radians(47.5))
    def d(p):
        ax,ay=a[1]*kx,a[0]*ky; bx,by=b[1]*kx,b[0]*ky; px,py=p[1]*kx,p[0]*ky
        dx,dy=bx-ax,by-ay; L=dx*dx+dy*dy
        if L==0: return math.hypot(px-ax,py-ay)
        t=max(0,min(1,((px-ax)*dx+(py-ay)*dy)/L)); return math.hypot(px-ax-t*dx,py-ay-t*dy)
    i,m=max(((i,d(p)) for i,p in enumerate(P[1:-1],1)),key=lambda x:x[1])
    if m>eps: return rdp(P[:i+1],eps)[:-1]+rdp(P[i:],eps)
    return [a,b]
shp={}
for s,l in pts.items():
    l.sort(); P=[(la,lo) for _,la,lo in l]
    shp[s]=[[round(la,5),round(lo,5)] for la,lo in rdp(P,4)]
def geo(rid):
    out=[]
    for d in ('0','1'):
        s=pick.get((rid,d))
        if s and shp[s] not in out: out.append(shp[s])
    return out[:1] if rid in REG.values() else out
lines={k:{'name':k,'desc':routes[v]['route_desc'],'geo':geo(v)} for k,v in REG.items()}
# festive routes
sids={t['service_id'] for t in trips if t['route_id'] in F}
cal=collections.defaultdict(set)
for r in rd('calendar_dates.txt'):
    if r['service_id'] in sids and r['exception_type']=='1': cal[r['service_id']].add(r['date'])
ftrip={t['trip_id']:t for t in trips if t['route_id'] in F}
first={}; tstops=collections.defaultdict(list)
with zipfile.ZipFile(f'{G}/gtfs.zip') as z:
    f=io.TextIOWrapper(z.open('stop_times.txt'),encoding='utf-8-sig')
    for r in csv.DictReader(f):
        if r['trip_id'] in ftrip:
            tstops[r['trip_id']].append((int(r['stop_sequence']),r['stop_id'],r['departure_time']))
stops={s['stop_id']:s for s in rd('stops.txt')}
fest={}
for rid in F:
    r=routes[rid]; ts=[t for t in ftrip.values() if t['route_id']==rid]
    deps=collections.defaultdict(lambda: collections.defaultdict(list))
    stopset={}
    main={pick.get((rid,'0')),pick.get((rid,'1'))}
    for t in ts:
        st=sorted(tstops[t['trip_id']])
        if not st: continue
        if t['shape_id'] in main:
          for _,sid,_ in st:
            s=stops[sid]; stopset[s['stop_name']]=[round(float(s['stop_lat']),5),round(float(s['stop_lon']),5)]
        o=stops[st[0][1]]['stop_name']
        for d in cal[t['service_id']]:
            deps[d][f"{o} → {t['trip_headsign']}"].append(st[0][2][:5])
    fest[rid]={'name':r['route_short_name'],'desc':r['route_desc'],'type':r['route_type'],
      'geo':geo(rid),'stops':stopset,
      'days':{d:{k:sorted(v) for k,v in dd.items()} for d,dd in deps.items()}}
rid={'BKK_'+k:v['route_short_name'] for k,v in routes.items()}
feed=next(csv.DictReader(open(f'{G}/feed_info.txt',encoding='utf-8-sig')))['feed_version'] if os.path.exists(f'{G}/feed_info.txt') else ''
json.dump({'lines':lines,'fest':fest,'feed':feed,'rid':rid},open(sys.argv[2],'w'),ensure_ascii=False,separators=(',',':'))
