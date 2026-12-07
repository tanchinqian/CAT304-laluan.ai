"""Real-model ASGI smoke check; requires the already-installed model, never downloads it."""
import json
import os
import sys
from pathlib import Path
from unittest.mock import patch

os.environ["HF_HUB_OFFLINE"] = "1"
root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "services/nlp"))
import main
from fastapi.testclient import TestClient

catalogue = json.loads((root / "services/api/src/catalogue.json").read_text(encoding="utf-8"))
skills = {skill["id"]: skill["name"] for skill in catalogue["skills"]}
profiles = [{"id": role["id"], "text": role["name"] + ". Skills: " +
             ", ".join(skills[skill] for skill in role["skills"])} for role in catalogue["careers"]]

with TestClient(main.app) as client:
    assert main.model is not None, "The local embedding model must be available"
    for query in ["AI security engineer", "Backend engineer", "Pastry chef", "laluan-probe-nonexistent-occupation-7f39"]:
        response = client.post("/related-profiles", json={"query": query, "profiles": profiles})
        assert response.status_code == 200, response.status_code
        result = response.json()
        assert result["available"] and len(result["profiles"]) <= 3
        assert all(row["score"] >= result["threshold"] for row in result["profiles"])
        if query == "AI security engineer":
            assert any(row["id"] in {"cybersecurity", "cloud-security-engineer"} for row in result["profiles"])
        if query in {"Pastry chef", "laluan-probe-nonexistent-occupation-7f39"}:
            assert not result["profiles"]
        print(json.dumps({"query": query, "profiles": result["profiles"]}))
    assert client.post("/related-profiles", json={"query": "x", "profiles": profiles}).status_code == 422
    with patch("main.model", None):
        unavailable = client.post("/related-profiles", json={"query": "AI security engineer", "profiles": profiles}).json()
    assert unavailable["available"] is False and unavailable["profiles"] == []
print("PASS: real local model, HTTP request validation, unrelated queries and unavailable-model response")
