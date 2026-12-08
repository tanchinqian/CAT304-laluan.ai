"""Stage-1 evidence inventory only. Requires pypdf; never writes runtime/student data."""
import csv
import hashlib
import io
import json
import re
from pathlib import Path

from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data/usm/2026-27/audit"
CONFIG = {
    "US6481002": {"requirements": 60, "plan": [61, 62, 63], "registration": 63,
                  "units": 30, "load": 26, "training": [64, 65, 66], "slt": 69, "passing": 69, "diagram": 102},
    "US6481003": {"requirements": 61, "plan": [62, 63, 64], "registration": 64,
                  "units": 31, "load": 27, "training": [65, 66, 67], "slt": 70, "passing": 71, "diagram": 100},
    "US6481004": {"requirements": 60, "plan": [61, 62, 63], "registration": 63,
                  "units": 30, "load": 26, "training": [64, 65, 66], "slt": 69, "passing": 70, "diagram": 99},
}
SE_EDGES = [("CCA101", "CKC112", "C"), ("CCA101", "CCA202", None),
            ("CCA102", "CCA202", None), ("CCA103", "CKS223", None),
            ("CKS223", "CKS321", None), ("CCA202", "CFS451", None), ("CFS451", "CFS452", None)]
CS_EDGES = [("CCA101", "CKC112", "C"), ("CCA101", "CCA202", None),
            ("CCA102", "CCA202", None), ("CCA103", "CCA202", None),
            ("CCA103", "CKC211", None), ("CCA202", "CFC451", None), ("CFC451", "CFC452", None)]


def compact(text):
    return re.sub(r"\s+", " ", text).strip()


def printed_page(text):
    tail = text.strip().splitlines()[-1:]
    return int(tail[0].strip()) if tail and re.fullmatch(r"\d{1,3}", tail[0].strip()) else None


def build():
    catalogue_path = ROOT / "services/api/src/catalogue.json"
    catalogue_bytes = catalogue_path.read_bytes()
    catalogue = json.loads(catalogue_bytes)
    courses = {course["id"]: course for course in catalogue["courses"]}
    evidence, documents, programme_rules, prerequisites, study_plan = [], [], [], [], []
    rows = []
    for programme in catalogue["programmes"]:
        pid, config = programme["id"], CONFIG[programme["id"]]
        pdf = ROOT / "reference/handbooks" / programme["sourceFile"]
        digest = hashlib.sha256(pdf.read_bytes()).hexdigest()
        assert digest == programme["sourceSha256"], f"Changed handbook requires re-audit: {pid}"
        reader = PdfReader(pdf)
        pages = [page.extract_text(extraction_mode="layout") or "" for page in reader.pages]
        documents.append({"programmeId": pid, "programmeName": programme["name"],
                          "sourceFile": pdf.name, "sha256": digest, "pdfPageCount": len(pages)})

        def source(key, numbers, section, excerpt=None, visual=False):
            numbers = numbers if isinstance(numbers, list) else [numbers]
            eid = pid + ":" + key
            assert eid not in {item["id"] for item in evidence}
            texts = [pages[n-1] for n in numbers]
            evidence.append({"id": eid, "programmeId": pid, "sourceFile": pdf.name,
                             "sourceSha256": digest, "pdfPages": numbers,
                             "printedPages": [printed_page(text) for text in texts],
                             "section": section, "excerpt": excerpt if excerpt is not None else compact(" ".join(texts))[:2200],
                             "extraction": "visual-diagram-transcription" if visual else "PDF-text",
                             "reviewStatus": "candidate-human-review-required"})
            return eid

        req_source = source("requirements", config["requirements"], "School programme requirement list")
        unit_text = compact(pages[config["units"]-1])
        assert "40 hours of student learning time" in unit_text
        units_source = source("units", config["units"], "2.2 Interpretation of Unit/Credit/Course",
                              "One unit is equivalent to 40 hours of student learning time. Units registered and passed are known as credits.")
        load_text = compact(pages[config["load"]-1])
        assert re.search(r"Active\s+2\.00\s*&\s*Above\s+9\s+20", load_text)
        assert re.search(r"P1\s+1\.99\s*&\s*Below\s+9\s+12\s+P2\s+9\s+10", load_text)
        load_source = source("registration-load", config["load"], "2.1.3 Course registration general information")
        registration_source = source("school-registration", config["registration"], "School course registration guideline")
        training_source = source("industrial-training", config["training"], "Industrial training description and admission conditions")
        slt_source = source("slt", config["slt"], "Student Learning Time definition/reference")
        passing_source = source("passing", config["passing"], "Condition for Passing Course")
        diagram_source = source("prerequisite-diagram", config["diagram"], "Appendix C: sequential/concurrent prerequisites",
                                "Arrow relationships transcribed by visual inspection. Legend: Sequential; Sequential and passed with C Grade. Asterisk footnote repeats Semester I.", True)
        plan_sources = {n: source("study-plan-"+str(n), n, "Ideal study plan (advisory, not current offerings)") for n in config["plan"]}

        year, semester = None, None
        for n in config["plan"]:
            for line in pages[n-1].splitlines():
                if "Course Registration Guideline" in line:
                    break
                heading = re.search(r"Year\s+([1-4])\s+Semester\s+([12])\s+Courses", line)
                if heading:
                    year, semester = map(int, heading.groups())
                match = re.match(r"\s*([A-Z]{3}\d{3}[A-Z]?)\s+(.+)", line)
                if not match or year is None:
                    continue
                code = match[1]
                study_plan.append({"programmeId": pid, "listedCode": code, "suggestedYear": year,
                                   "suggestedSemester": semester, "rawRow": compact(line),
                                   "source": plan_sources[n],
                                   "inImportedProgramme": any(item["courseId"] == code for item in programme["requirements"]),
                                   "reviewStatus": "candidate-human-review-required", "enforceable": False,
                                   "interpretation": "ideal-sequence-only-not-confirmed-offering"})

        edges = SE_EDGES if pid == "US6481002" else CS_EDGES
        for predecessor, successor, grade in edges:
            if pid == "US6481004":
                predecessor, successor = predecessor + "W", successor + "W"
            prerequisites.append({"id": f"{pid}:{predecessor}>{successor}", "programmeId": pid,
                                  "predecessorAsPrinted": predecessor, "successorAsPrinted": successor,
                                  "predecessorId": predecessor if predecessor in courses else None,
                                  "successorId": successor if successor in courses else None,
                                  "relationshipAsPrinted": "sequential-with-C-grade" if grade else "sequential",
                                  "gradeAsPrinted": grade, "source": diagram_source,
                                  "reviewStatus": "blocked-code-scope-confirmation" if pid == "US6481004" else "candidate-human-review-required",
                                  "enforceable": False})

        # Extract the actual text list, not the similar-looking unit-exemption table.
        training_text = compact(" ".join(pages[n-1] for n in config["training"]))
        start = training_text.index("To qualify for the industrial training")
        end = training_text.index("Students are expected", start)
        admission = training_text[start:end]
        assert "108 credits" in admission and "CGPA of 2.0" in admission
        training_courses = list(dict.fromkeys(re.findall(r"\b([A-Z]{3}\d{3})/3\b", admission)))
        required_ids = {item["courseId"] for item in programme["requirements"]}
        outside = [code for code in training_courses if code not in required_ids]
        training_code = "CFS453" if pid == "US6481002" else "CFC453"
        programme_rules.append({"programmeId": pid, "reviewStatus": "candidate-human-review-required", "enforceable": False,
            "credits": {"asImportedCore": sum(item["credits"] for item in programme["requirements"] if item["category"] == "core"),
                        "importedCourseCount": len(programme["requirements"]), "electivesToChoose": programme["electivesToChoose"],
                        "freeModuleMinimumCreditsAsImported": programme["freeModuleMinimumCredits"], "requirementsSource": req_source,
                        "graduationTotalAsPrinted": 120, "graduationSource": plan_sources[config["plan"][-1]],
                        "fullGraduationAuditAvailable": False},
            "electiveWindowAsDiagrammed": {"from": {"year": 3, "semester": 1}, "through": {"year": 4, "semester": 2},
                                           "source": diagram_source, "reviewStatus": "blocked-code-scope-confirmation" if pid == "US6481004" else "candidate-human-review-required",
                                           "individualCourseAvailabilityEstablished": False},
            "studyDurationAsPrinted": {"minimumSemesters": 8, "maximumSemesters": 14, "source": req_source},
            "generalLoadAsPrinted": {"rows": [{"status": "Active", "PNGAsPrinted": "2.00 & Above", "minUnits": 9, "maxUnits": 20},
                                                {"status": "P1", "PNGAsPrinted": "1.99 & Below", "minUnits": 9, "maxUnits": 12},
                                                {"status": "P2", "PNGAsPrinted": None, "minUnits": 9, "maxUnits": 10}], "source": load_source,
                                      "conflict": "School guideline also discusses final-year registration above 25 units with approval; do not resolve rule precedence automatically."},
            "schoolExceptionsAsPrinted": {"finalYearAboveUnits": 25, "approval": "Deputy Dean (Academic, Career and International)",
                                           "probationApprovalRequired": True, "source": registration_source},
            "universityCourseSemesterPatternsAsPrinted": {"source": registration_source, "patterns": {
                "HFF226": ["II"], "SHE103E": ["I"], "SHE104E": ["II"], "WAR122": ["II"],
                "WAR123E": ["II"], "WUS101": ["II"], "LKM400": ["I", "II"], "SHE102": ["I"],
                "English Language (no individual course code supplied)": ["I", "II"]},
                "interpretation": "handbook-pattern-only-not-a-confirmed-current-offering"},
            "workload": {"totalSLTHoursPerUnit": 40, "source": units_source, "definitionSource": slt_source,
                         "contactHoursPerCourseKnown": False, "independentStudyHoursPerCourseKnown": False},
            "passing": {"courseworkAndFinalExamMustPass": True, "source": passing_source},
            "industrialTraining": {"courseId": training_code, "CGPAAsPrinted": 2.0, "accumulatedCreditsAsPrinted": 108,
                                   "academicStatusAsPrinted": "active", "courseListAsPrinted": training_courses,
                                   "courseGPAClauseAsPrinted": "Taken and passed all of the following core courses with a GPA of 2.0",
                                   "courseListOutsideImportedProgramme": outside,
                                   "englishConditionAsPrinted": "MUET Band 4 OR passed LMT100 with at least C grade",
                                   "durationWeeks": 24, "semesterAsPrinted": "Year 4 Semester II",
                                   "otherCoursesDuringTrainingAsPrinted": "not allowed during Semester II",
                                   "source": training_source, "admissionExcerpt": admission},
            "currentSemesterOfferings": {"status": "not-provided", "weeklySessions": "not-provided", "source": load_source}})

        for requirement in programme["requirements"]:
            code = requirement["courseId"]
            course = courses[code]
            matches = [item for item in study_plan if item["programmeId"] == pid and item["listedCode"] == code]
            incoming = [edge["id"] for edge in prerequisites if edge["programmeId"] == pid and edge["successorId"] == code]
            scope_sources = [item for item in course["sources"] if item["programmeId"] == pid]
            rows.append({"programmeId": pid, "courseId": code, "courseName": course["name"],
                         "categoryAsImported": requirement["category"], "creditsAsImported": requirement["credits"],
                         "requirementsSource": req_source, "courseDescriptionSources": scope_sources,
                         "derivedTotalSLTHours": requirement["credits"] * 40, "workloadSource": units_source,
                         "workloadType": "derived-total-SLT-not-contact-hours",
                         "studyPlanEntries": matches, "prerequisiteCandidateIds": incoming,
                         "prerequisiteStatus": "candidate-human-review-required" if incoming else "not-established",
                         "prerequisiteDiagramSource": diagram_source,
                         "prerequisiteDiagramStatus": "blocked-code-scope-confirmation" if pid == "US6481004" else "visual-candidates-only",
                         "industrialTrainingConditionsSource": training_source if code == training_code else None,
                         "contactHoursStatus": "not-established", "offeringStatus": "not-provided",
                         "reviewStatus": "candidate-human-review-required", "enforceable": False})

    assert len({row["courseId"] for row in rows}) == len(courses) == 47
    assert len(rows) == sum(len(p["requirements"]) for p in catalogue["programmes"])
    evidence_ids = {item["id"] for item in evidence}
    assert all(edge["source"] in evidence_ids for edge in prerequisites)
    assert not any(edge["enforceable"] for edge in prerequisites)
    for pid in CONFIG:
        edges = [edge for edge in prerequisites if edge["programmeId"] == pid and edge["predecessorId"] and edge["successorId"]]
        graph = {}
        for edge in edges:
            graph.setdefault(edge["predecessorId"], []).append(edge["successorId"])
        def visit(code, trail):
            assert code not in trail, f"Candidate prerequisite cycle in {pid}: {code}"
            for successor in graph.get(code, []):
                visit(successor, trail | {code})
        for code in graph:
            visit(code, set())
    assert catalogue_bytes == catalogue_path.read_bytes(), "Runtime catalogue changed during audit"
    OUT.mkdir(parents=True, exist_ok=True)
    def write(name, value):
        (OUT/name).write_text(json.dumps(value, ensure_ascii=False, indent=2)+"\n", encoding="utf-8")
    write("evidence.json", {"stage": 1, "runtimeUse": False,
                           "runtimeCatalogueSha256": hashlib.sha256(catalogue_bytes).hexdigest(),
                           "documents": documents, "evidence": evidence})
    write("programme-rule-candidates.json", programme_rules)
    write("prerequisite-candidates.json", prerequisites)
    write("study-plan-observations.json", study_plan)
    write("course-inventory.json", rows)
    output = io.StringIO(newline="")
    fields = ["programmeId", "courseId", "courseName", "categoryAsImported", "creditsAsImported", "derivedTotalSLTHours", "suggestedYearSemester", "prerequisiteStatus", "contactHoursStatus", "offeringStatus", "reviewStatus"]
    writer = csv.DictWriter(output, fieldnames=fields, lineterminator="\n"); writer.writeheader()
    for row in rows:
        data = {key: row[key] for key in fields if key != "suggestedYearSemester"}
        data["suggestedYearSemester"] = "; ".join(f"Y{p['suggestedYear']}S{p['suggestedSemester']}" for p in row["studyPlanEntries"])
        writer.writerow(data)
    (OUT/"course-inventory.csv").write_text(output.getvalue(), encoding="utf-8")
    print(json.dumps({"uniqueCourses": 47, "programmeCourseRows": len(rows), "candidateDiagramEdges": len(prerequisites),
                      "evidenceEntries": len(evidence), "studyPlanObservations": len(study_plan), "runtimeCatalogueUnchanged": True}))


if __name__ == "__main__":
    build()
