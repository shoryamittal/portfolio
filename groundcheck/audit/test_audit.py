import unittest
import audit
class AuditTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):cls.result=audit.run()
 def test_split(self):self.assertEqual([len(self.result['groups'][k]) for k in ('train','calibration','test')],[72,24,24])
 def test_abi(self):self.assertTrue(self.result['reproduced_published_metrics']);self.assertEqual(self.result['threshold'],.6)
 def test_metrics(self):
  s=self.result['systems']['selective'];self.assertEqual((s['right_support'],s['pred_support'],s['correct_decisive'],s['decisive'],s['gold_answerable']),(4,9,15,29,96))
  self.assertAlmostEqual(s['support_precision'],4/9);self.assertAlmostEqual(s['decisive_precision'],15/29);self.assertAlmostEqual(s['answerable_recall'],15/96)
 def test_always_unknown(self):
  u=self.result['systems']['always_unknown'];self.assertEqual(u['correct'],120);self.assertEqual(u['coverage'],0);self.assertIsNone(u['support_precision']);self.assertIsNone(u['decisive_precision']);self.assertEqual(u['answerable_recall'],0)
 def test_sensitivity(self):
  for row in self.result['fresh_seed_sensitivity']:self.assertEqual(row['threshold'],.6);self.assertEqual(row['selective']['n'],216);self.assertEqual(row['selective']['clusters'],24)
 def test_permutation_reference(self):self.assertEqual(self.result['record_reversal']['reference_policy']['changed_decisions'],0)
if __name__=='__main__':unittest.main()
