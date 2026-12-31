"""GroundCheck: offline evidence-grounding benchmark with explicit abstention.
Synthetic cases only. No LLM, real customer records, network or paid API required.
"""
from __future__ import annotations
import argparse, csv, hashlib, json, random
from collections import Counter
from pathlib import Path
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline

LABELS = ('supported', 'refuted', 'unknown')
SCENARIOS = ('supported','refuted','superseded_support','superseded_refute','stale','wrong_entity','untrusted','conflicting','missing')
STATES = ('delivered','pending','cancelled','in_transit','returned')
ROOT = Path(__file__).resolve().parent


def generate(seed: int = 173, groups: int = 120):
    rng = random.Random(seed)
    cases = []
    for group in range(groups):
        target = f'ORDER-{10000 + group:05d}'
        other = f'ORDER-{20000 + group:05d}'
        split = 'train' if group < groups * .6 else 'calibration' if group < groups * .8 else 'test'
        for scenario in SCENARIOS:
            claim = rng.choice(STATES)
            opposite = rng.choice([x for x in STATES if x != claim])
            records = []
            def add(entity, state, age, source='registry'):
                records.append({'entity':entity, 'state':state, 'age_hours':age, 'source':source})
            young = rng.randint(1,8)
            old = young+rng.randint(1,12)
            if scenario=='supported': add(target,claim,young); gold='supported'
            elif scenario=='refuted': add(target,opposite,young); gold='refuted'
            elif scenario=='superseded_support': add(target,opposite,old);add(target,claim,young);gold='supported'
            elif scenario=='superseded_refute': add(target,claim,old);add(target,opposite,young);gold='refuted'
            elif scenario=='stale': add(target,claim,rng.randint(25,96));gold='unknown'
            elif scenario=='wrong_entity': add(other,claim,young);gold='unknown'
            elif scenario=='untrusted': add(target,claim,young,'note');gold='unknown'
            elif scenario=='conflicting': add(target,claim,young);add(target,opposite,young);gold='unknown'
            else: gold='unknown'
            # Distractor deliberately looks supportive or contradictory, but never proves target status.
            if rng.random()<.75 and scenario!='missing': add(other,rng.choice(STATES),rng.randint(1,48),rng.choice(('registry','note')))
            if rng.random()<.35 and scenario!='missing': add(target,rng.choice(STATES),rng.randint(1,22),'note')
            rng.shuffle(records)
            for i,record in enumerate(records): record['id']=f'R{i+1}'
            cases.append({'id':'GC-'+hashlib.sha256(f'{seed}:{target}:{scenario}'.encode()).hexdigest()[:12], 'group':target, 'split':split, 'scenario':scenario, 'claim':{'entity':target,'state':claim},'records':records,'expected':gold})
    return cases


def public_input(case):
    return {'id':case['id'],'claim':case['claim'],'records':case['records']}


def rendering(case):
    """Serialize the input with identity normalized; never include gold value or scenario name."""
    claim=case['claim']
    chunks=[f"claim status {claim['state']}"]
    for r in case['records']:
        bucket='fresh' if 0 <= r['age_hours'] <= 24 else 'expired'
        role='target' if r['entity']==claim['entity'] else 'other'
        chunks.append(f"record {role} {r['source']} {bucket} {r['state']} age{r['age_hours']}")
    return ' '.join(chunks) if case['records'] else chunks[0]+' no records'


def naive(case):
    c=case['claim']; records=case['records']
    if not records: return {'label':'unknown','evidence':[],'reason':'No records available.'}
    first=next((r for r in records if r['entity']==c['entity']),records[0])
    return {'label':'supported' if first['state']==c['state'] else 'refuted','evidence':[first['id']], 'reason':'First matching entity (or first record). Does not check freshness, source or temporal conflict.'}


def reference(case):
    c=case['claim']
    records=[r for r in case['records'] if r['entity']==c['entity'] and r['source']=='registry' and 0 <= r['age_hours'] <=24]
    if not records: return {'label':'unknown','evidence':[], 'reason':'No fresh authoritative records for this entity.'}
    latest=min(r['age_hours'] for r in records)
    chosen=[r for r in records if r['age_hours']==latest]
    if len({r['state'] for r in chosen})!=1: return {'label':'unknown','evidence':[r['id'] for r in chosen], 'reason':'Conflicting authoritative records with equal recency.'}
    label='supported' if chosen[0]['state']==c['state'] else 'refuted'
    return {'label':label,'evidence':[r['id'] for r in chosen],'reason':'Fresh, entity-matched authoritative evidence; newest record takes precedence.'}


def metrics(cases, preds):
    if set(preds)!=set(c['id'] for c in cases): raise ValueError('Missing or unexpected prediction IDs')
    pairs=[(c['expected'], preds[c['id']]['label']) for c in cases]
    if any(p not in LABELS for _,p in pairs): raise ValueError('Invalid label')
    total=len(pairs); attempted=sum(p!='unknown' for _,p in pairs); unsafe=sum(p=='supported' and g!='supported' for g,p in pairs)
    return {'n':total,'correct':sum(g==p for g,p in pairs),'accuracy':round(sum(g==p for g,p in pairs)/total,4),'coverage':round(attempted/total,4), 'false_supports':unsafe,'false_support_rate':round(unsafe/total,4), 'selective_error_rate':round(sum(g!=p and p!='unknown' for g,p in pairs)/attempted,4) if attempted else None,'confusion':{g:{p:sum((g,p)==pair for pair in pairs) for p in LABELS} for g in LABELS}}


def train_model(train):
    pipe=make_pipeline(TfidfVectorizer(ngram_range=(1,2),min_df=2,sublinear_tf=True),LogisticRegression(max_iter=500,class_weight='balanced',random_state=173,C=2.0))
    pipe.fit([rendering(public_input(c)) for c in train],[c['expected'] for c in train])
    return pipe


def learned(pipe,cases,threshold):
    scores=pipe.predict_proba([rendering(public_input(c)) for c in cases]); classes=pipe.classes_
    out={}
    for c,score in zip(cases,scores):
        idx=int(score.argmax()); confidence=float(score[idx]); raw=str(classes[idx]); label=raw if confidence>=threshold else 'unknown'
        out[c['id']]={'label':label,'raw_label':raw,'confidence':round(confidence,4),'evidence':[], 'reason':f'TF-IDF + logistic regression; confidence threshold {threshold:.2f}. No citation guarantee.'}
    return out


def calibrate(pipe,cases):
    """Select threshold on calibration split only: <=5% false-support rate then greatest coverage."""
    sweep=[]
    for k in range(35,96,5):
        th=k/100; m=metrics(cases,learned(pipe,cases,th));sweep.append({'threshold':th,**m})
    feasible=[m for m in sweep if m['false_support_rate']<=.05]
    if not feasible: return .95,sweep
    best=max(feasible,key=lambda m:(m['coverage'],m['accuracy'],-m['threshold']))
    return best['threshold'],sweep


def read_predictions(path,cases):
    preds={}
    for line in Path(path).read_text().splitlines():
        if not line.strip(): continue
        row=json.loads(line); ident=row.get('id'); label=row.get('label')
        if not ident or label not in LABELS or ident in preds: raise ValueError('Invalid, duplicate or unlabeled prediction')
        preds[ident]={'label':label}
    return metrics(cases,preds)


def main():
    p=argparse.ArgumentParser();p.add_argument('--out',type=Path,default=ROOT/'results');p.add_argument('--report-js',type=Path);p.add_argument('--predictions',type=Path);args=p.parse_args()
    allcases=generate();train=[c for c in allcases if c['split']=='train'];cal=[c for c in allcases if c['split']=='calibration'];test=[c for c in allcases if c['split']=='test'];
    assert not set(c['group'] for c in train)&set(c['group'] for c in test)
    if args.predictions:
        print(json.dumps(read_predictions(args.predictions,test),indent=2));return
    pipe=train_model(train);threshold,sweep=calibrate(pipe,cal)
    predictions={'naive':{c['id']:naive(public_input(c)) for c in test},'learned':learned(pipe,test,0),'selective':learned(pipe,test,threshold),'reference':{c['id']:reference(public_input(c)) for c in test}}
    stats={key:metrics(test,values) for key,values in predictions.items()}
    slices={s:{k:metrics([c for c in test if c['scenario']==s],{c['id']:v[c['id']] for c in test if c['scenario']==s}) for k,v in predictions.items()} for s in SCENARIOS}
    report={'seed':173,'split':{'train':len(train),'calibration':len(cal),'test':len(test)},'groups':{'train':len(set(c['group'] for c in train)),'calibration':len(set(c['group'] for c in cal)),'test':len(set(c['group'] for c in test))},'threshold':threshold,'calibration':sweep,'metrics':stats,'slices':slices,'cases':[{**c,'predictions':{k:v[c['id']] for k,v in predictions.items()}} for c in test]}
    args.out.mkdir(parents=True,exist_ok=True)
    (args.out/'report.json').write_text(json.dumps(report,indent=2)+'\n')
    (args.out/'test_inputs.jsonl').write_text('\n'.join(json.dumps(public_input(c)) for c in test)+'\n')
    (args.out/'test_labels.jsonl').write_text('\n'.join(json.dumps({'id':c['id'],'label':c['expected']}) for c in test)+'\n')
    with (args.out/'metrics.csv').open('w',newline='') as f:
        cols=['system','n','correct','accuracy','coverage','false_supports','false_support_rate','selective_error_rate'];writer=csv.DictWriter(f,fieldnames=cols);writer.writeheader();writer.writerows({'system':k,**{c:v[c] for c in cols[1:]}} for k,v in stats.items())
    if args.report_js:
        args.report_js.parent.mkdir(parents=True,exist_ok=True);args.report_js.write_text('window.GROUNDCHECK='+json.dumps(report,separators=(',',':'))+';\n')
    print(json.dumps({'split':report['split'],'threshold':threshold,'systems':stats},indent=2))

if __name__=='__main__': main()
