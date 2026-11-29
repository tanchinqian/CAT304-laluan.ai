"""Extract the supplied SA2627 handbooks. Requires pypdf; not an app dependency.

Usage: python scripts/import-usm-handbooks.py --source-dir PATH
Source PDFs stay in ignored reference/handbooks/. No skill mappings are inferred.
"""

import argparse
import hashlib
import json
import re
import shutil
from pathlib import Path

from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "data/usm/2026-27"
PROGRAMMES = [
    ("US6481002", "Software Engineering", 60, 54),
    ("US6481003", "Intelligent Computing", 61, 54),
    ("US6481004", "Computing Infrastructure", 60, 53),
]
HEADER = re.compile(r"^\s*([A-Z]{3}\d{3})\s*/\s*(\d+)\s+(.+?)\s*$")


def compact(text):
    return re.sub(r"\s+", " ", text).strip()


def extract(path, programme, requirement_page, printed_page):
    reader = PdfReader(path)
    pages = [p.extract_text(extraction_mode="layout") or "" for p in reader.pages]
    requirements = []
    category = "core"
    for line in pages[requirement_page - 1].splitlines():
        if "Field-Elective" in line:
            category = "field-elective"
        elif "Specialization Courses" in line:
            category = "specialisation"
        match = re.search(r"\d+\.\s+([A-Z]{3}\d{3})/(\d+)\s*:\s*(.+)", line)
        if match:
            code, credits, title = match.groups()
            # The IC core table says CKC325; its course list and description use CKS325.
            canonical = "CKS325" if programme == "US6481003" and code == "CKC325" else code
            requirements.append({"courseId": canonical, "listedCode": code,
                                 "listedName": compact(title), "credits": int(credits),
                                 "category": category})
    assert len(requirements) == (34 if programme == "US6481002" else 28)

    records = []
    current = None
    active = False
    for number, page in enumerate(pages, 1):
        if re.search(r"^7\.2\s+Course Descriptions\s*$", page, re.M):
            active = True
            page = re.split(r"7\.2\s+Course Descriptions", page, maxsplit=1)[1]
        if active and re.search(r"APPENDIX\s+A", page):
            break
        if not active:
            continue
        for line in page.splitlines():
            line = line.strip()
            if not line or re.fullmatch(r"\d+|Level\s+\d+", line):
                continue
            header = HEADER.match(line)
            if header:
                code, credits, name = header.groups()
                current = {"id": code, "name": compact(name), "credits": int(credits),
                           "programmeId": programme, "sourceFile": path.name,
                           "pdfPages": [], "printedPages": [], "lines": []}
                records.append(current)
            elif current:
                current["lines"].append(line)
            if current and number not in current["pdfPages"]:
                current["pdfPages"].append(number)
                footer = re.search(r"^\s*(\d+)\s*$", pages[number - 1].splitlines()[-1])
                current["printedPages"].append(int(footer.group(1)) if footer else None)
    for record in records:
        text = "\n".join(record.pop("lines"))
        # Bullets are the actual outcome boundaries, even when a page lacks the introductory sentence.
        parts = re.split(r"[\u2022\uf0b7]", text)
        record["description"] = compact(re.split(r"At the end of the course", parts[0], flags=re.I)[0])
        record["outcomes"] = [compact(p) for p in parts[1:] if compact(p)]
        assert record["description"] and record["outcomes"], record["id"]
        assert not any(HEADER.match(x) for x in record["outcomes"])
    return {"id": programme, "name": next(x[1] for x in PROGRAMMES if x[0] == programme),
            "academicYear": "2026/27", "requirements": requirements,
            "electivesToChoose": 6 if programme == "US6481002" else 0,
            "freeModuleMinimumCredits": 10,
            "sourceFile": path.name, "requirementsPdfPage": requirement_page,
            "requirementsPrintedPage": printed_page,
            "sourceSha256": hashlib.sha256(path.read_bytes()).hexdigest()}, records


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-dir", type=Path, required=True)
    args = parser.parse_args()
    OUTPUT.mkdir(parents=True, exist_ok=True)
    references = ROOT / "reference/handbooks"
    references.mkdir(parents=True, exist_ok=True)
    programmes, variants = [], []
    for code, _, page, label in PROGRAMMES:
        matches = list(args.source_dir.glob(f"{code}*SA2627.pdf"))
        if len(matches) != 1:
            raise ValueError(f"Expected exactly one {code} SA2627 PDF")
        source = matches[0]
        if source.resolve() != (references / source.name).resolve():
            shutil.copy2(source, references / source.name)
        programme, records = extract(source, code, page, label)
        programmes.append(programme)
        variants.extend(records)

    courses = []
    for code in sorted({r["courseId"] for p in programmes for r in p["requirements"]}):
        evidence = [v for v in variants if v["id"] == code]
        assert evidence, f"No description for {code}"
        memberships = [p for p in programmes if any(r["courseId"] == code for r in p["requirements"])]
        # Shared code, one course; retain each handbook's wording in source-variants.json.
        record = max(evidence, key=lambda v: len(v["outcomes"]))
        name = "Software System Engineering" if code == "CKS324" else record["name"]
        courses.append({"id": code, "name": name, "credits": record["credits"],
                        "description": record["description"], "outcomes": record["outcomes"],
                        "programmeIds": [p["id"] for p in memberships],
                        "skills": [], "prerequisites": [], "offerings": [],
                        "mappingStatus": "Pending review", "prerequisiteStatus": "Not transcribed",
                        "source": f"USM SA2627, {record['sourceFile'][:9]}, printed pp. "
                                  + ", ".join(str(p) for p in record["printedPages"]),
                        "sources": [{k: v[k] for k in ("programmeId", "sourceFile", "pdfPages", "printedPages")}
                                    for v in evidence]})
    # Preserve the existing illustrative career/resource catalogue while replacing sample university courses.
    catalogue_path = ROOT / "services/api/src/catalogue.json"
    catalogue = json.loads(catalogue_path.read_text(encoding="utf-8"))
    catalogue.update({"notice": "USM SA2627 course records; accepted skill mappings pending review. Career profiles and external resource mappings remain illustrative.",
                      "edition": "USM-2026-27", "programmes": programmes, "courses": courses})
    for path, obj in [(catalogue_path, catalogue), (OUTPUT / "source-variants.json", variants)]:
        path.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"uniqueCourses": len(courses), "sourceDescriptions": len(variants),
                      "programmes": [{"id": p["id"], "courses": len(p["requirements"])} for p in programmes]}))


if __name__ == "__main__":
    main()
