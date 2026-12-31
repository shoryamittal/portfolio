"""Independent AI-assisted extension to GroundCheck; synthetic audit, not applicant's prior work."""
from __future__ import annotations
import argparse, copy, csv, json, platform, random
from pathlib import Path
from collections import Counter
import sklearn
import benchmark as b
ROOT=Path(__file__).parent
FRESH_SEEDS=(174,175,176,177,178)
def ratio(a,z):return a/z if z else None
def metrics(cases,preds):
    assert len(cases)==len(preds)
    pairs=[(c['expected'],preds[c['id']]['label']) for c in cases]
    assert all(g in b.LABELS and p in b.LABELS for g,p in pairs)
    n=len(pairs);known=sum(g!='unknown' for g,p in pairs);unknown=n-known
    decisive=sum(p!='unknown' for g,p in pairs)
    support=sum(p=='supported' for g,p in pairs)
    refute=sum(p=='refuted' for g,p in pairs)
    correct_decisive=sum(g==p and p!='unknown' for g,p in pairs)
    right_support=sum(g==p=='supported' for g,p in pairs)
    right_refute=sum(g==p=='refuted' for g,p in pairs)
    false_support=support-right_support
    false_refute=refute-right_refute
    correct_unknown=sum(g==p=='unknown' for g,p in pairs)
    groups=Counter(c['group'] for c in cases)
    return {
        'n':n,'clusters':len(groups),'min_cluster_size':min(groups.values()),'max_cluster_size':max(groups.values()),
        'gold_answerable':known,'gold_unknown':unknown,'gold_support':sum(g=='supported' for g,p in pairs),
        'gold_refute':sum(g=='refuted' for g,p in pairs),'correct':sum(g==p for g,p in pairs),
        'accuracy':ratio(sum(g==p for g,p in pairs),n),'coverage':ratio(decisive,n),
        'decisive':decisive,'correct_decisive':correct_decisive,'decisive_precision':ratio(correct_decisive,decisive),
        'decisive_error':ratio(decisive-correct_decisive,decisive),
        'pred_support':support,'right_support':right_support,'support_precision':ratio(right_support,support),
        'support_recall':ratio(right_support,sum(g=='supported' for g,p in pairs)),
        'pred_refute':refute,'right_refute':right_refute,'refute_precision':ratio(right_refute,refute),
        'false_support':false_support,'false_support_rate_all':ratio(false_support,n),
        'false_refute':false_refute,'false_refute_rate_all':ratio(false_refute,n),
        'answerable_recall':ratio(correct_decisive,known),
        'answerable_attempts':sum(g!='unknown' and p!='unknown' for g,p in pairs),
        'answerable_coverage':ratio(sum(g!='unknown' and p!='unknown' for g,p in pairs),known),
        'unknown_correct':correct_unknown,'unknown_abstention_rate':ratio(correct_unknown,unknown),
        'unknown_unsupported_assertions':sum(g=='unknown' and p!='unknown' for g,p in pairs),
        'unknown_assertion_rate':ratio(sum(g=='unknown' and p!='unknown' for g,p in pairs),unknown),
        'confusion':{g:{p:sum((g,p)==x for x in pairs) for p in b.LABELS} for g in b.LABELS}}
def fixed(cases,label):return {c['id']:{'label':label} for c in cases}
def run():
    allcases=b.generate(seed=173)
    train=[c for c in allcases if c['split']=='train'];cal=[c for c in allcases if c['split']=='calibration'];test=[c for c in allcases if c['split']=='test']
    groups={k:sorted(set(c['group'] for c in cases)) for k,cases in [('train',train),('calibration',cal),('test',test)]}
    assert all(not set(groups[a])&set(groups[z]) for a,z in [('train','calibration'),('train','test'),('calibration','test')])
    pipe=b.train_model(train);threshold,sweep=b.calibrate(pipe,cal)
    preds={'always_unknown':fixed(test,'unknown'),'naive':{c['id']:b.naive(b.public_input(c)) for c in test},
           'learned':b.learned(pipe,test,0),'selective':b.learned(pipe,test,threshold),
           'reference_policy':{c['id']:b.reference(b.public_input(c)) for c in test}}
    public=json.loads((ROOT/'published_summary.json').read_text());assert threshold==public['threshold']
    for key in ['naive','learned','selective','reference']:
        own=b.metrics(test,preds['reference_policy' if key=='reference' else key])
        assert own==public['metrics'][key],(key,own,public['metrics'][key])
    base={k:metrics(test,p) for k,p in preds.items()}
    rows=[]
    for seed in (173,*FRESH_SEEDS):
        cases=[c for c in b.generate(seed=seed) if c['split']=='test']
        assert set(c['group'] for c in cases)==set(groups['test'])
        if seed!=173:assert not set(c['id'] for c in cases)&set(c['id'] for c in test)
        row={'seed':seed,'threshold':threshold,'same_generator':True,'same_normalized_template_family':True}
        for tag,p in [('always_unknown',fixed(cases,'unknown')),('learned',b.learned(pipe,cases,0)),('selective',b.learned(pipe,cases,threshold)),('reference_policy',{c['id']:b.reference(b.public_input(c)) for c in cases})]:
            row[tag]=metrics(cases,p)
        rows.append(row)
    # Reversal is semantics-preserving because evidence precedence is timestamp and source-based.
    reversed_cases=copy.deepcopy(test)
    for c in reversed_cases:c['records'].reverse()
    assert all(b.reference(b.public_input(c))['label']==c['expected'] for c in reversed_cases)
    reversal={}
    for tag,orig,new in [('naive',preds['naive'],{c['id']:b.naive(b.public_input(c)) for c in reversed_cases}),
                         ('learned',preds['learned'],b.learned(pipe,reversed_cases,0)),
                         ('selective',preds['selective'],b.learned(pipe,reversed_cases,threshold)),
                         ('reference_policy',preds['reference_policy'],{c['id']:b.reference(b.public_input(c)) for c in reversed_cases})]:
        changed=[c['id'] for c in test if orig[c['id']]['label']!=new[c['id']]['label']]
        reversal[tag]={'changed_decisions':len(changed),'changed_fraction':len(changed)/len(test),'changed_ids':changed,'before':metrics(test,orig),'after':metrics(reversed_cases,new)}
    return {'python':platform.python_version(),'sklearn':sklearn.__version__,'original_seed':173,'training_n':len(train),'calibration_n':len(cal),'test_n':len(test),'groups':groups,'threshold':threshold,'reproduced_published_metrics':True,'systems':base,
        'calibration_metrics_at_selected_threshold':metrics(cal,b.learned(pipe,cal,threshold)),
        'calibration_sweep':[{'threshold':s['threshold'],**metrics(cal,b.learned(pipe,cal,s['threshold']))} for s in sweep],
        'test_sweep_descriptive_only':[{'threshold':s['threshold'],**metrics(test,b.learned(pipe,test,s['threshold']))} for s in sweep],
        'fresh_seed_sensitivity':rows,'record_reversal':reversal}
if __name__=='__main__':
    out=run();(ROOT/'audit_results.json').write_text(json.dumps(out,indent=2)+'\n')
    keys=('n','clusters','accuracy','coverage','support_precision','decisive_precision','answerable_recall','answerable_coverage','false_support','false_support_rate_all','false_refute','unknown_assertion_rate')
    def output(title,m):
        print(title,', '.join(f"{k}: {'undefined' if m[k] is None else f'{m[k]:.4f}' if type(m[k]) is float else m[k]}" for k in keys))
    print('Embedded published metrics reproduced, scikit-learn',out['sklearn'],'threshold',out['threshold'])
    for k,v in out['systems'].items():output(k,v)
    for row in out['fresh_seed_sensitivity']:output('Frozen selective seed '+str(row['seed']),row['selective'])
    for k,v in out['record_reversal'].items():print('Reversed',k,v['changed_decisions'],'changed; before acc',v['before']['accuracy'],'after',v['after']['accuracy'])
    with (ROOT/'audit_summary.csv').open('w',newline='') as f:
        w=csv.DictWriter(f,fieldnames=['run','system',*keys]);w.writeheader()
        for k,v in out['systems'].items():w.writerow({'run':'seed173','system':k,**{x:v[x] for x in keys}})
        for row in out['fresh_seed_sensitivity'][1:]:
            for k in ('always_unknown','learned','selective','reference_policy'):
                w.writerow({'run':f"seed{row['seed']}",'system':k,**{x:row[k][x] for x in keys}})
        for k,v in out['record_reversal'].items():w.writerow({'run':'reverse173','system':k,**{x:v['after'][x] for x in keys}})
