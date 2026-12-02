import os,tempfile,unittest
from pathlib import Path
from unittest.mock import patch
from research_output import report_path

class EvidencePreservation(unittest.TestCase):
    def test_explicit_private_directory_required(self):
        with patch.dict(os.environ,{},clear=True):
            with self.assertRaises(RuntimeError):report_path('reference.private.json')

    def test_repository_and_media_targets_rejected(self):
        for directory in [str(Path(__file__).resolve().parents[4]/'generated'),r'C:\Media\generated']:
            with patch.dict(os.environ,{'OPEN_FOTO_RAW_RESEARCH_STATE':directory}):
                with self.assertRaises(RuntimeError):report_path('reference.private.json')

    def test_existing_evidence_and_path_escape_cannot_be_overwritten(self):
        with tempfile.TemporaryDirectory() as directory:
            with patch.dict(os.environ,{'OPEN_FOTO_RAW_RESEARCH_STATE':directory}):
                target=report_path('reference.private.json')
                target.write_text('preserve this evidence',encoding='utf-8')
                with self.assertRaises(FileExistsError):report_path('reference.private.json')
                with self.assertRaises(RuntimeError):report_path('../escaped.private.json')
                self.assertEqual(target.read_text(encoding='utf-8'),'preserve this evidence')

if __name__=='__main__':unittest.main()
