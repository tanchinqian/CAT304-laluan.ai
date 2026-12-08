type Career = { id: string; name: string; skills: string[]; source?: {framework: string; code?: string} };
export type RelatedResult = {
  query: string;
  status: "ready" | "empty" | "unavailable";
  profiles: {id: string; score: number}[];
};

export default function RelatedProfiles({ result, careers, skills, selected, busy, noVerifiedSource, onSelect, onRetry }: {
  result: RelatedResult;
  careers: Career[];
  skills: {id: string; name: string}[];
  selected?: string;
  busy: boolean;
  noVerifiedSource?: boolean;
  onSelect: (id: string) => void;
  onRetry: () => void;
}) {
  return <div className="related-profiles">
    <h3>Related profiles</h3>
    {noVerifiedSource ? <p role="status">
      No verified occupation profile was found for “{result.query}”{result.status === "ready" && result.profiles.length
        ? ", but we found related profiles. Review one before using its skills."
        : "."}
    </p> : <p>Your target stays “{result.query}”. Review a profile before using its skills.</p>}
    {result.status === "unavailable" ? <div className="panel-note" role="status">
      <p>Related profiles could not be loaded. Try again when the NLP service is available.</p>
      <button type="button" className="button button-secondary" disabled={busy} onClick={onRetry}>Retry related profiles</button>
    </div> : result.status === "empty" ? <p role="status">No close profiles were found in the current catalogue. You can keep your target and try another title.</p> :
      <ul className="related-profile-list">{result.profiles.map(({id}) => {
        const career = careers.find(career => career.id === id);
        if (!career) return null;
        return <li key={id}>
          <details>
            <summary>{career.name}{selected === id && <span className="badge">Selected</span>}</summary>
            <div className="related-profile-detail">
              <p><strong>Profile skills</strong></p>
              <ul>{career.skills.map(id => <li key={id}>{skills.find(skill => skill.id === id)?.name || id}</li>)}</ul>
              {career.source && <p>Catalogue reference: {career.source.framework}{career.source.code ? ` · ${career.source.code}` : ""}</p>}
              <p>Suggested from wording similarity between your target and this profile’s title and skills.</p>
              <button type="button" className="button button-secondary" disabled={busy || selected === id} onClick={() => onSelect(id)}>
                {selected === id ? "Profile selected" : `Use ${career.name}`}
              </button>
            </div>
          </details>
        </li>;
      })}</ul>}
  </div>;
}
