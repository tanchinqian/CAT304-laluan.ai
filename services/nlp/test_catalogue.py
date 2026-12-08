import json
import unittest
from pathlib import Path
from unittest.mock import patch

from main import MatchRequest, match, RelatedProfilesRequest, related_profiles
import torch


class CatalogueRequestTest(unittest.TestCase):
    def test_related_profiles_rank_by_similarity_filter_and_never_default(self):
        request = RelatedProfilesRequest(query="Fixture target", profiles=[
            {"id": "low", "text": "Unrelated profile"},
            {"id": "second", "text": "Second profile"},
            {"id": "first", "text": "First profile"},
        ])
        with patch("main.model") as encoder:
            encoder.encode.return_value = torch.tensor([[1., 0.], [0., 1.], [.6, .8], [.8, .6]])
            result = related_profiles(request)
        self.assertEqual([row["id"] for row in result["profiles"]], ["first", "second"])
        self.assertEqual(result["profiles"][0]["score"], .8)
        with patch("main.model", None):
            result = related_profiles(request)
        self.assertFalse(result["available"])
        self.assertEqual(result["profiles"], [])

    def test_phrase_coverage_counts_clos_once_and_keeps_unmatched_skills(self):
        with patch("main.model", None):
            result = match(MatchRequest(
                outcomes=["Python and Python programming.", "Use PYTHON.", "Analyse systems."],
                skills=["Python", "SQL"],
                aliases={"Python": ["Python programming"]},
            ))
        python, sql = result["comparisons"]
        self.assertEqual(python["phraseCloCount"], 2)
        self.assertEqual(python["phraseCoverage"], 66.7)
        self.assertTrue(python["matched"])
        self.assertEqual(sql["phraseCoverage"], 0)
        self.assertFalse(sql["matched"])
        self.assertIsNone(sql["semanticSimilarity"])

    def test_empty_outcomes_produce_no_evidence(self):
        with patch("main.model") as encoder:
            result = match(MatchRequest(outcomes=[""], skills=["Programming"]))
        encoder.encode.assert_not_called()
        self.assertEqual(result["matches"], [])
        self.assertEqual(result["missing"], ["Programming"])

    def test_each_complete_programme_fits_one_match_request(self):
        catalogue_path = Path(__file__).resolve().parents[1] / "api/src/catalogue.json"
        catalogue = json.loads(catalogue_path.read_text(encoding="utf-8"))
        outcomes = {course["id"]: course["outcomes"] for course in catalogue["courses"]}
        for programme in catalogue["programmes"]:
            with self.subTest(programme=programme["id"]):
                selected = [
                    outcome
                    for requirement in programme["requirements"]
                    for outcome in outcomes[requirement["courseId"]]
                ]
                request = MatchRequest(outcomes=selected, skills=["Programming"])
                self.assertEqual(request.outcomes, selected)
