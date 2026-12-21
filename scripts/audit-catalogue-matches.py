"""Batch the production NLP matching rules for a local catalogue audit."""
import json
import os
import sys
from pathlib import Path

os.environ['ENABLE_EMBEDDINGS'] = 'false'
os.environ['HF_HUB_OFFLINE'] = '1'
os.environ['TRANSFORMERS_OFFLINE'] = '1'
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'services' / 'nlp'))
import main as nlp_service
from sentence_transformers import SentenceTransformer, util
import torch

payload = json.load(sys.stdin)
model_path = Path(sys.argv[1]).resolve()
if not (model_path / 'model.safetensors').exists():
    raise SystemExit('Local Sentence Transformer weights are required: ' + str(model_path))
torch.set_num_threads(min(4, os.cpu_count() or 1))
model = SentenceTransformer(str(model_path), local_files_only=True)
skills = payload['skills']
names = [s['name'] for s in skills]
aliases = {s['name']: s.get('aliases', []) for s in skills}
items = payload['items']
sentences = []
spans = []
for item in items:
    start = len(sentences)
    sentences.extend(s.text for outcome in item['outcomes']
                     for s in nlp_service.nlp(outcome).sents)
    spans.append((start, len(sentences)))
vectors = model.encode(sentences, convert_to_tensor=True, normalize_embeddings=True,
                       show_progress_bar=False, batch_size=32)
skill_vectors = model.encode(names, convert_to_tensor=True, normalize_embeddings=True,
                             show_progress_bar=False)
similarities = util.cos_sim(vectors, skill_vectors)
result = {}
nearest = {}
for item, (start, end) in zip(items, spans):
    phrase = nlp_service.match(nlp_service.MatchRequest(
        outcomes=item['outcomes'], skills=names, aliases=aliases))['matches']
    found = {m['name']: m for m in phrase}
    if end > start:
        nearest[item['id']] = {}
        for index, name in enumerate(names):
            scores = similarities[start:end, index]
            best = int(scores.argmax().item())
            score = float(scores[best].item())
            nearest[item['id']][skills[index]['id']] = {
                'score': round(score, 4), 'evidence': sentences[start + best]}
            if name not in found and score >= nlp_service.similarity_threshold:
                found[name] = {'name': name, 'score': round(score, 4), 'method': 'embedding',
                               'evidence': sentences[start + best]}
    result[item['id']] = [{**found[s['name']], 'skillId': s['id']}
                          for s in skills if s['name'] in found]

# Verify the batched implementation against the actual endpoint logic on a sample.
nlp_service.model = model
for item in [i for i in items if i['id'] in {'CKS322', 'MS-CLOUD-INTRO', 'MS-GIT-INTRO'}]:
    sample = skills
    direct = nlp_service.match(nlp_service.MatchRequest(
        outcomes=item['outcomes'], skills=[s['name'] for s in sample], aliases=aliases))['matches']
    actual = {(m['name'], m['method']) for m in direct}
    batched = {(m['name'], m['method']) for m in result[item['id']] if m['skillId'] in {s['id'] for s in sample}}
    if actual != batched:
        raise SystemExit('Batch match differs from production sample: ' + item['id'])
json.dump({'threshold': nlp_service.similarity_threshold, 'model': str(model_path),
           'matches': result, 'nearest': nearest}, sys.stdout)
