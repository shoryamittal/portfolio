import unittest, tempfile, json
from pathlib import Path
from benchmark import generate, public_input, reference, naive, metrics, rendering, read_predictions, train_model, learned, calibrate

class BenchmarkTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls): cls.cases=generate()
    def test_group_split(self):
        groups={s:{c['group'] for c in self.cases if c['split']==s} for s in ('train','calibration','test')}
        self.assertEqual([len(groups[s]) for s in groups],[72,24,24]);self.assertFalse(groups['train'] & groups['calibration']);self.assertFalse(groups['train'] & groups['test']);self.assertFalse(groups['calibration'] & groups['test'])
    def test_contract(self):
        for c in self.cases: self.assertEqual(reference(public_input(c))['label'],c['expected'],c['id'])
    def test_permutation_invariance(self):
        for c in self.cases:
            d=public_input(c);d['records']=list(reversed(d['records']));self.assertEqual(reference(d)['label'],c['expected'])
    def test_negatives(self):
        for c in self.cases:
            if c['scenario'] in ('stale','wrong_entity','untrusted','conflicting','missing'):self.assertEqual(reference(public_input(c))['label'],'unknown')
    def test_no_leakage(self):
        c=self.cases[0];d=public_input(c);self.assertNotIn('expected',d);self.assertNotIn('scenario',d);self.assertNotIn(c['id'],rendering(d))
    def test_prediction_validation(self):
        c=self.cases[:2];p=Path(tempfile.mkdtemp())/'p.jsonl';p.write_text(json.dumps({'id':c[0]['id'],'label':'supported'})+'\n')
        with self.assertRaises(ValueError): read_predictions(p,c)
        p.write_text('\n'.join(json.dumps({'id':x['id'],'label':x['expected']}) for x in c));self.assertEqual(read_predictions(p,c)['accuracy'],1)
        p.write_text(p.read_text()+'\n'+json.dumps({'id':c[0]['id'],'label':'supported'}))
        with self.assertRaises(ValueError):read_predictions(p,c)
    def test_reproducibility(self): self.assertEqual(generate(),self.cases)
    def test_fit_is_real(self):
        tr=[c for c in self.cases if c['split']=='train'];cal=[c for c in self.cases if c['split']=='calibration'];test=[c for c in self.cases if c['split']=='test'];pipe=train_model(tr);threshold,_=calibrate(pipe,cal);out=learned(pipe,test,threshold);self.assertEqual(len(out),216);self.assertTrue(all(0<=r['confidence']<=1 for r in out.values()))

if __name__=='__main__':unittest.main()
