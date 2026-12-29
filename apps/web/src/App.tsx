import { selectionPreview } from "./plan-preview";
import CompletedCoursesModal, {
  type CompletedExternalEntry,
  type CompletedUsmEntry,
} from "./CompletedCoursesModal";
import ConfirmDialog from "./ConfirmDialog";
import LearningPlanTracks from "./LearningPlanTracks";
import CompletedActivities, { type CompletedActivity } from "./CompletedActivities";
import { type AcademicResult, type PlanningState, GRADES_DESC, GradeSelect, RetakeBadge, durationHours } from "./LearningPlanning";
import { normalizeCourseName, slotsOverlap } from "../../../shared/timetable.mjs";
import TimetableCourseChecklist from "./TimetableCourseChecklist";
import TimetableGrid, { type AnchorRect } from "./TimetableGrid";
import LearningHistory, { type CareerRow, type CompletedRow } from "./LearningHistory";
import CareerSwitchDialog, { type CareerSwitch } from "./CareerSwitchDialog";
import StudyPlanner, { type PlanCourse } from "./StudyPlanner";
import TimetableCoursePicker from "./TimetableCoursePicker";
import CareerPicker from "./CareerPicker";
import RelatedProfiles, { type RelatedResult } from "./RelatedProfiles";
import { allowedHistory, isCompulsory, selectableElective } from "../../../shared/course-selection.mjs";
import { planningSemester, semesterAfterProfile } from "../../../shared/academic-semester.mjs";
import { normalizeCareerTitle } from "../../../shared/career-titles.mjs";
import { FormEvent, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  User,
} from "@firebase/auth";
import { firebaseAuth } from "./firebase";
import { Icon } from "./Icon";
import { BackgroundSketch, type SketchVariant } from "./BackgroundSketches";

type Session = {
  course: string;
  group: string;
  day: string;
  start: string;
  end: string;
  semester?: string;
};
type Conflict = { group: string; status: string; overlaps: string[] };
// Schedule checks are only shown once there are class times to compare.
const isComparedCheck = (check: Conflict) => check.status !== "Timetable not checked";
type Item = {
  id: string;
  name: string;
  description: string;
  skills: string[];
  prerequisites: string[];
  prerequisiteCandidates?: {
    programmeId: string;
    predecessorId: string;
    gradeAsPrinted: string | null;
    relationshipAsPrinted: string;
    source: string;
    reviewStatus: string;
    enforceable: boolean;
  }[];
  outcomes?: string[];
  skillEvidence?: Record<string, { outcomeIndices?: number[] }>;
  programmeIds?: string[];
  planningEvidence?: {programmeId:string;suggestedSemesters:{year:number;semester:number;source:string}[]}[];
  source: string;
  provider?: string;
  url?: string;
  matches?: {skillId:string;method:string;evidence:string;score:number}[];
  prerequisiteText?: string;
  cost?: string;
  eligibility?: {status:string;reasons:string[]};
  recommendationReason?: string;
  preparation?: { id: string; name: string; status: string; basis: string; minimumGrade?: string }[];
  supports?: string[];
  category?: string;
  prerequisiteStatus?: string;
  durationHours?: number|null;
  credits?: number;
  synthetic?: boolean;
  kind?: string;
  mappingStatus?: string;
  addressed?: string[];
  unmet?: string[];
  rank?: number;
  conflicts?: Conflict[];
};
type Catalogue = {
  programmes?: {
    id: string;
    name: string;
    academicYear: string;
    requirements: { courseId: string; category: string; credits: number }[];
  }[];
  skills: { id: string; name: string }[];
  careers: { id: string; name: string; skills: string[]; source?: {framework: string; code?: string} }[];
  courses: Item[];
  resources: Item[];
};
type Profile = {
  programme: string;
  year: string;
  currentSemester?: "1" | "2";
  careerId: string;
  careerTitle?: string;
  comparisonCareerId?: string;
  courses: string[];
  courseYears?: Record<string, string>;
};
type Analysis = {
  careerId: string;
  covered: string[];
  missing: string[];
  required: number;
  score: number;
  date: string;
  sources: Record<
    string,
    {
      id: string;
      name: string;
      kind: string;
      completionYear?: string;
      evidence: string[];
      source: string;
      matches?: {method: string; score: number}[];
    }[]
  >;
};
type Workspace = PlanningState & {
  completedCourseIds?:string[];
  activitySummary?:{ids:string[];total:number;completed:number;remaining:number};
  timetableCourses?:Item[];
  nlpMappings?: {
    courses?: Record<string, { skillId: string; evidence: string }[]>;
    comparisons?: Record<string, {
      name: string;
      matched: boolean;
      method: string | null;
      phraseCloCount: number;
      cloCount: number;
      phraseCoverage: number;
      threshold: number;
      semanticSimilarity: number | null;
      closestEvidence: string;
    }[]>;
  };
  revision: number;
  profile: Profile;
  catalogueChanged?: boolean;
  activities: Record<string, string>;
  activityCompletedAt?: Record<string, string>;
  learningHistory?: { id: string; name: string; kind: string; completedAt?: string; removedAt?: string }[];
  careerHistory?: { careerId: string; endedAt: string; activities: { id: string; name: string; status: string }[] }[];
  updatedAt?: string;
  weeklyGoal?: { weekStart: string; target: number };
  timetable: Session[];
  semester: string;
  analysis: Analysis | null;
  analysisStatus: string;
  retrievedCareer?: {
    source: string;
    requestedTitle?: string;
    verificationStatus?: string;
    reviewStatus?: string;
    version?: string;
    sources?: { url: string; provider: string; occupationCode: string; occupationTitle: string; retrievedAt: string }[];
    canonicalTitle: string;
    malaysianContextNote?: string;
    skills: {
      id: string;
      name: string;
      aliases: string[];
      matchedCatalogue: boolean;
      evidence?: {statementIndex: number; quote: string}[];
    }[];
    matchedSkillIds: string[];
    retrievedAt?: string;
  } | null;
  careerRetrievalStatus?: string;
  careerRetrievalOutcome?: string;
  careerRetrievalQuery?: string;
  careerRetrievalCached?: boolean;
  careerSourceCandidates?: {code: string; title: string; url: string}[];
  relatedProfiles?: RelatedResult;
  candidates: {
    matches: {
      name: string;
      method: string;
      score: number;
      evidence?: string;
    }[];
    embeddingAvailable: boolean;
    note: string;
  } | null;
  recommendations: Item[];
  ongoingPlanOptions?: Item[];
  unaddressedPlanSkills?: string[] | null;
  planGeneration?: { provider: "gemini"; model: string; generatedAt: string };
  activityChecks: Record<string, Conflict[]>;
  plan: {
    id: string;
    order: number;
    explanation: string;
    item: Item;
    conflicts: Conflict[];
  }[];
  planStatus: string;
  planCareerId?: string;
  planNeedsUpdate?: boolean;
  snapshots: {
    date: string;
    careerId: string;
    score: number;
    covered: number;
    reason: string;
  }[];
};
type Config = {
  authRequired: boolean;
  storage: string;
  geminiConfigured: boolean;
};
const api = import.meta.env.VITE_API_URL || "http://localhost:4000";
const tabs = [
  "Overview & progress",
  "Academic Profile",
  "Skill-Gap Analysis",
  "Recommendations",
  "Learning Plan",
];
const icons = [
  "overview",
  "profile",
  "analysis",
  "recommendations",
  "plan",
] as const;
const tabSketches: SketchVariant[] = [
  "compass",
  "notebook",
  "magnifying",
  "books",
  "roadmap",
];
const weekdays = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
];
const sessionColors = [
  { id: "purple", label: "Purple", swatch: "#5f259f" },
  { id: "gold", label: "Amber", swatch: "#b4780c" },
  { id: "blue", label: "Blue", swatch: "#1d4ed8" },
  { id: "teal", label: "Teal", swatch: "#0f766e" },
  { id: "green", label: "Green", swatch: "#166534" },
  { id: "rose", label: "Rose", swatch: "#be123c" },
  { id: "orange", label: "Orange", swatch: "#c2410c" },
  { id: "slate", label: "Slate", swatch: "#3f3f46" },
] as const;
const blankSession = (): Session => ({
  course: "",
  group: "A",
  day: "Monday",
  start: "09:00",
  end: "10:00",
});
const canonicalSession = (row: Session) => ({
  course: row.course,
  group: row.group,
  day: row.day,
  start: row.start,
  end: row.end,
});
const canonicalTimetable = (rows: Session[]) => JSON.stringify(rows.map(canonicalSession));
// Workspaces keep one timetable. Older ones may still hold rows from another
// semester; those are not shown and the next save removes them.
function currentTimetable(state: Workspace) {
  const rowsFor = (semester: string) =>
    state.timetable.filter(row => (row.semester || state.semester) === semester);
  const current = rowsFor(planningSemester(state.semester, state.profile.currentSemester));
  return current.length ? current : rowsFor(state.semester);
}
function sessionId() {
  let id = localStorage.getItem("laluan-session");
  if (!id) {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      id = crypto.randomUUID();
    } else if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
      const bytes = crypto.getRandomValues(new Uint8Array(16));
      bytes[6] = (bytes[6] & 0x0f) | 0x40;
      bytes[8] = (bytes[8] & 0x3f) | 0x80;
      const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
      id = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    } else {
      id = "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
        const r = Math.floor(Math.random() * 16);
        return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
      });
    }
    localStorage.setItem("laluan-session", id);
  }
  return id;
}
function dateLabel(value?: string, withTime = false) {
  if (!value) return "Not saved yet";
  return new Date(value).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
  });
}
function normaliseProfile(p: Profile, c: Catalogue | null): Profile {
  return {
    programme: p.programme,
    year: p.programme || p.currentSemester ? p.year : "",
    currentSemester: p.currentSemester,
    careerId: p.careerId,
    comparisonCareerId: p.comparisonCareerId,
    careerTitle:
      p.careerTitle ?? c?.careers.find((r) => r.id === p.careerId)?.name ?? "",
    courses: p.courses,
    ...(p.courseYears === undefined ? {} : { courseYears: p.courseYears }),
  };
}
function profileInputs(profile: Profile) {
  return {
    programme: profile.programme,
    year: profile.year,
    currentSemester: profile.currentSemester ?? "",
    careerId: profile.careerId,
    comparisonCareerId: profile.comparisonCareerId ?? "",
    careerTitle: profile.careerTitle ?? "",
    courses: [...profile.courses].sort().map((id) => ({
      id,
      completionYear: profile.courseYears?.[id] ?? "",
    })),
  };
}
export default function App() {
  const [navigationOpen, setNavigationOpen] = useState(false);
  const [config, setConfig] = useState<Config | null>(null);
  const [catalog, setCatalog] = useState<Catalogue | null>(null);
  const [state, setState] = useState<Workspace | null>(null);
  const [profile, setProfile] = useState<Profile>({
    programme: "",
    year: "",
    careerId: "",
    careerTitle: "",
    courses: [],
  });
  const [tab, setTabState] = useState(tabs[0]);
  const [profileResetVersion,setProfileResetVersion]=useState(0);
  const [learningDirty,setLearningDirty]=useState<Record<string,boolean>>({});
  const reportLearningDirty=useCallback((section:string,changed:boolean)=>setLearningDirty(previous=>previous[section]===changed?previous:{...previous,[section]:changed}),[]);
  const [careerSwitch, setCareerSwitch] = useState<CareerSwitch | null>(null);
  const [confirmation,setConfirmation]=useState<{title:string;message:string;confirmLabel:string;destructive?:boolean;epoch:number;run:()=>void}|null>(null);
  function openConfirmation(next: {title:string;message:string;confirmLabel:string;destructive?:boolean;run:()=>void}) {
    setConfirmation({ ...next, epoch: identityEpoch.current });
  }
  function discardUnsavedChanges() {
    if (state) {
      setRecordsDraft([...(state.academicRecords || [])]);
      setProfile(normaliseProfile(state.profile, catalog));
      setSessions(currentTimetable(state));
      setSemester(planningSemester(state.semester, state.profile.currentSemester));
    } else {
      setRecordsDraft([]);
    }
    setSessionFormOpen(false);
    setEditingSession(null);
    setSessionError("");
    setEditingCoursework(false);
    setGradeValidationAttempted(false);
    setLearningDirty({});
  }
  function setTab(next:string, onNavigate?: () => void){
    if(next!==tab&&Object.values(learningDirty).some(Boolean)){
      openConfirmation({
        title:'Discard unsaved changes?',
        message:'Your unsaved academic profile, grade, timetable or study-availability edits have not been saved.',
        confirmLabel:'Discard changes',
        run:()=>{
          discardUnsavedChanges();
          onNavigate?.();
          setTabState(next);
        },
      });
      return;
    }
    onNavigate?.();
    setTabState(next);
  }

  const [skillFilter, setSkillFilter] = useState<"all" | "missing" | "covered">("all");
  const [recTab, setRecTab] = useState<"all" | "courses" | "external" | "selected">("all");
  const [recordsDraft, setRecordsDraft] = useState<AcademicResult[]>([]);
  const [editingCoursework, setEditingCoursework] = useState(false);
  const [gradeValidationAttempted, setGradeValidationAttempted] = useState(false);
  const [completedModalTab, setCompletedModalTab] = useState<"usm" | "external" | null>(null);
  const [authError, setAuthError] = useState("");
  const [search, setSearch] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!firebaseAuth);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [register, setRegister] = useState(false);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pendingLabel, setPendingLabel] = useState("Loading your workspace…");
  const [message, setMessage] = useState("");
  const [toastAction, setToastAction] = useState<{ label: string; run: () => void; undo?: boolean } | null>(null);
  const [failed, setFailed] = useState(false);
  const [toastPaused, setToastPaused] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [semester, setSemester] = useState("2026/27-1");
  const [sessions, setSessions] = useState<Session[]>([]);
  const [entry, setEntry] = useState<Session>(blankSession());
  const [courseColors, setCourseColors] = useState<Record<string, string>>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("laluan-timetable-colors") || "{}");
      return saved && typeof saved === "object" ? saved : {};
    } catch {
      return {};
    }
  });
  const [entryColor, setEntryColor] = useState<string>("purple");
  const [sessionFormOpen, setSessionFormOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<number | null>(null);
  const [sessionError, setSessionError] = useState("");
  const [sessionPosition, setSessionPosition] = useState({left: 300, top: 160});
  const [sessionAnchor, setSessionAnchor] = useState<AnchorRect>();
  const [timetableView, setTimetableView] = useState<"week" | "list">(() =>
    window.matchMedia("(max-width: 760px)").matches ? "list" : "week",
  );
  const [timetableResetVersion, setTimetableResetVersion] = useState(0);
  const [timetableResetting, setTimetableResetting] = useState(false);
  const [gridToolbarTarget, setGridToolbarTarget] = useState<HTMLDivElement | null>(null);
  const [resourceSkill, setResourceSkill] = useState("");
  const [planCourseKey, setPlanCourseKey] = useState("");
  const [reviewCourseId, setReviewCourseId] = useState("");
  const [selectedComparisonName, setSelectedComparisonName] = useState("");
  const [evidenceView, setEvidenceView] = useState<"outcomes" | "matching">("outcomes");
  const [activeRecId, setActiveRecId] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const picker = useRef<HTMLDetailsElement>(null);
  const sessionCourse = useRef<HTMLInputElement>(null);
  const sessionAdd = useRef<HTMLButtonElement>(null);
  const sessionReset = useRef<HTMLButtonElement>(null);
  const sessionEditor = useRef<HTMLElement>(null);
  const activeAction = useRef<{ epoch: number; token: number } | null>(null);
  const actionSequence = useRef(0);
  const identityEpoch = useRef(0);
  const loadSequence = useRef(0);
  const resetIdentityState = useCallback(() => {
    identityEpoch.current++;
    activeAction.current = null;
    setConfirmation(null);
    setCareerSwitch(null);
    setTimetableResetting(false);
    setBusy(false);
    setSessionFormOpen(false);
    setPlanCourseKey("");
    setEditingSession(null);
    setSessionError("");
    setEntry(blankSession());
    setEntryColor("purple");
    setSessions([]);
    setSemester("2026/27-1");
    setTimetableResetVersion((version) => version + 1);
  }, []);
  useEffect(() => {
    if (firebaseAuth)
      return onAuthStateChanged(firebaseAuth, (u) => {
        resetIdentityState();
        setUser(u);
        setState(null);
        setCatalog(null);
        if (!u) {
          setPassword("");
        }
        setAuthReady(true);
      });
  }, [resetIdentityState]);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    setSessionError("");
    if (tab !== tabs[1]) setEditingCoursework(false);
    setGradeValidationAttempted(false);
    setCompletedModalTab(null);
  }, [tab]);
  useEffect(() => {
    if (sessionFormOpen && (tab === tabs[1] || tab === tabs[4])) sessionCourse.current?.focus({preventScroll: true});
  }, [sessionFormOpen, tab]);
  // Open beside the clicked class without covering it or leaving the screen.
  useLayoutEffect(() => {
    const editor = sessionEditor.current;
    const parent = editor?.offsetParent as HTMLElement | null;
    if (!sessionFormOpen || !editor || !parent) return;
    const host = parent.getBoundingClientRect();
    // Rects are in screen pixels, so undo any app zoom before positioning.
    const scale = host.width / parent.offsetWidth || 1;
    const width = editor.offsetWidth, height = editor.offsetHeight, gap = 10, edge = 12;
    const maxLeft = Math.max(edge, parent.offsetWidth - width - edge);
    if (!sessionAnchor) {
      setSessionPosition({ left: maxLeft, top: 140 });
      return;
    }
    const left = (sessionAnchor.left - host.left) / scale, right = (sessionAnchor.right - host.left) / scale;
    const top = (sessionAnchor.top - host.top) / scale, bottom = (sessionAnchor.bottom - host.top) / scale;
    const screenTop = -host.top / scale + edge;
    const screenBottom = (window.innerHeight - host.top) / scale - edge;
    let x = right + gap, y = top;
    if (x > maxLeft) x = left - gap - width;
    if (x < edge) {
      // No room on either side: use the space below, or above when below is too short.
      x = Math.min(Math.max(edge, left), maxLeft);
      y = bottom + gap + height > screenBottom && top - gap - height >= screenTop ? top - gap - height : bottom + gap;
    }
    setSessionPosition({ left: x, top: Math.max(edge, screenTop, Math.min(y, screenBottom - height)) });
  }, [sessionFormOpen, sessionAnchor]);
  useEffect(() => {
    if (!sessionFormOpen) return;
    function dismissOutside(event: PointerEvent) {
      if (timetableResetting || confirmation) return;
      const target = event.target;
      if (!(target instanceof Node) || sessionEditor.current?.contains(target) ||
          sessionAdd.current?.contains(target) || sessionReset.current?.contains(target) ||
          (target instanceof Element && target.closest(".confirmation-dialog"))) return;
      setSessionFormOpen(false);
      setEditingSession(null);
      setSessionError("");
    }
    document.addEventListener("pointerdown", dismissOutside, true);
    return () => document.removeEventListener("pointerdown", dismissOutside, true);
  }, [sessionFormOpen, timetableResetting, confirmation]);
  useEffect(() => {
    if (!message || failed || toastPaused || busy) return;
    const timer = window.setTimeout(() => setMessage(""), 5500);
    return () => window.clearTimeout(timer);
  }, [message, failed, toastPaused, busy]);
  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (
        picker.current?.open &&
        !picker.current.contains(event.target as Node)
      )
        picker.current.open = false;
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 760px)");
    const resize = () => setTimetableView(media.matches ? "list" : "week");
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, []);
  const request = useCallback(
    async (path: string, method = "GET", body?: object) => {
      const epoch = identityEpoch.current;
      const token = path === "/api/config" ? undefined : await user?.getIdToken();
      const response = await fetch(`${api}${path}`, {
        method,
        headers: {
          "Content-Type": "application/json",
          "x-dev-session": sessionId(),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(120000),
      });
      const responseText = await response.text();
      let data: any;
      try {
        data = JSON.parse(responseText);
      } catch {
        const endpoint = `${api}${path}`;
        if (response.status === 404)
          throw new Error(
            `The API does not recognize ${path} (HTTP 404). Restart the backend so it loads the latest routes, then retry.`,
          );
        throw new Error(
          `The server returned an unreadable response for ${path} (HTTP ${response.status}). Check that the API is running at ${endpoint}, then retry.`,
        );
      }
      if (response.status === 401 && user && firebaseAuth &&
          epoch === identityEpoch.current) {
        await signOut(firebaseAuth);
      }
      if (!response.ok)
        throw new Error(data.error || "Request failed. Please retry.");
      return data;
    },
    [user],
  );
  function accept(s: Workspace, c: Catalogue | null, path = "load") {
    setState(s);
    if (path === "/api/profile/reset") { setSearch(""); setPickerYear("1"); closeSession(); setEntry(blankSession()); setCourseColors({}); try { for (const key of ["laluan-timetable-colors", "laluan-timetable-axes", "laluan-timetable-end-hour"]) localStorage.removeItem(key); } catch {} setProfileResetVersion(version => version + 1); }
    if (path === "load" || path === "/api/profile/reset" || path === "/api/academic-records" || path === "/api/profile" || path === "/api/career/comparison")
      setProfile(normaliseProfile(s.profile, c));
    // Finding a career saves only the career. Keep other unsaved profile edits.
    if (path === "/api/career/retrieve" && ["source_checked", "matched_catalogue"].includes(s.careerRetrievalOutcome || ""))
      setProfile(current => ({ ...current, careerId: s.profile.careerId, careerTitle: s.profile.careerTitle,
        comparisonCareerId: s.profile.comparisonCareerId }));
    if (path === "/api/profile" || path === "/api/profile/reset") {
      setEditingCoursework(false);
      setGradeValidationAttempted(false);
    }
    // Ticks belong to one career. Otherwise apply only what the save added or
    // removed, so ticks that are not saved yet survive other changes. Drop ticks
    // the new year, semester or analysis no longer offers, as they cannot be saved.
    const careerOf = (row: Workspace) => row.profile.careerId || row.profile.comparisonCareerId || "";
    const saved = Object.keys(s.activities);
    if (!state || path === "load" || path === "/api/profile/reset" || careerOf(state) !== careerOf(s))
      setSelected(saved);
    else {
      const before = Object.keys(state.activities);
      const offered = (id: string) => !s.analysis || s.recommendations.some(x => x.id === id);
      setSelected(current => [...new Set([
        ...current.filter(id => saved.includes(id) || (!before.includes(id) && offered(id))),
        ...saved.filter(id => !before.includes(id)),
      ])]);
    }
    if (["load", "/api/timetable", "/api/profile/reset", "/api/profile"].includes(path)) {
      setSessions(currentTimetable(s));
      setSemester(planningSemester(s.semester, s.profile.currentSemester));
    }
  }
  const load = useCallback(async () => {
    const epoch = identityEpoch.current;
    const sequence = ++loadSequence.current;
    const current = () => epoch === identityEpoch.current && sequence === loadSequence.current;
    setBusy(true);
    setFailed(false);
    setPendingLabel("Loading your workspace…");
    setMessage("");
    try {
      const cfg = await request("/api/config");
      if (!current()) return;
      setConfig(cfg);
      if (cfg.authRequired && !user) {
        setState(null);
        return;
      }
      const [c, s] = await Promise.all([
        request("/api/catalogue"),
        request("/api/workspace"),
      ]);
      if (!current()) return;
      setCatalog(c);
      accept(s, c);
      setFailed(false);
    } catch (error) {
      if (!current()) return;
      setFailed(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to connect. Please retry.",
      );
    } finally {
      if (current()) setBusy(false);
    }
  }, [request, user]);
  useEffect(() => {
    if (authReady) void load();
  }, [load, authReady]);
  useEffect(() => {
    if (config?.authRequired) return;
    function onSessionStorage(event: StorageEvent) {
      if (event.key !== "laluan-session") return;
      resetIdentityState();
      setState(null);
      setCatalog(null);
      void load();
    }
    window.addEventListener("storage", onSessionStorage);
    return () => window.removeEventListener("storage", onSessionStorage);
  }, [config?.authRequired, resetIdentityState, load]);
  async function action(
    path: string,
    method: string,
    body: object = {},
    trackId?: string,
    options?: { pendingLabel?: string; successMessage?: string; onStart?: () => void; onSuccess?: () => void; onFinally?: () => void },
  ) {
    const epoch = identityEpoch.current;
    if (!state || busy || activeAction.current?.epoch === epoch) return;
    const token = ++actionSequence.current;
    activeAction.current = { epoch, token };
    options?.onStart?.();
    const labels: Record<string, [string, string]> = {
      "/api/profile/reset": ["Resetting academic profile…", "Workspace reset."],
      "/api/profile": [
        "Saving academic profile…",
        "Academic profile saved.",
      ],
      "/api/academic-records": [
        "Saving academic results…",
        "Academic results saved.",
      ],
      "/api/analyze": [
        "Analysing your recorded learning…",
        "Skill analysis updated.",
      ],
      "/api/activities": [
        "Saving selected activities…",
        "Learning activities saved.",
      ],
      "/api/activity": [
        "Saving activity and updating results…",
        "Activity status saved.",
      ],
      "/api/timetable": [
        "Saving timetable…",
        "Timetable saved.",
      ],
      "/api/plan": ["Preparing your learning plan…", "Learning plan updated."],
      "/api/goal": ["Saving weekly goal…", "Weekly goal saved."
      ],
      "/api/career/retrieve": [
        "Checking official career sources…",
        "Career source check completed.",
      ],
      "/api/career/related": ["Finding related profiles…", "Related profiles updated."],
      "/api/career/comparison": ["Saving comparison profile…", "Comparison profile updated. Your career goal is unchanged."],
    };
    setBusy(true);
    setFailed(false);
    setPendingLabel(options?.pendingLabel || labels[path]?.[0] || "Saving changes…");
    setMessage("");
    setToastAction(null);
    try {
      let revision = state.revision;
      if (trackId) {
        const tracked = await request("/api/activities", "PUT", {
          ids: [...Object.keys(state.activities), trackId],
          revision,
        });
        if (epoch !== identityEpoch.current) return;
        accept(tracked, catalog, "/api/activities");
        revision = tracked.revision;
      }
      let next: Workspace;
      // Switching back from History saves only the career, not form drafts.
      if (path === "/api/profile" && !(body as { fromHistory?: boolean }).fromHistory) {
        const b = body as { profile?: Profile };
        const p = b.profile;
        const defaultCurrent = currentRequiredIds.filter(id =>
          !recordsById.has(id) && !profile.courses.includes(id));
        const profileRecords = [...recordsDraft, ...defaultCurrent.map(courseId => ({
          courseId, result: "in-progress" as const, grade: null, semester: null,
        }))];
        const profileRecordsDirty = recordsDirty || defaultCurrent.length > 0;
        const sameProgramme = Boolean(
          p && state.profile.programme && p.programme === state.profile.programme,
        );
        const filterRecords = (programmeId: string) => {
          if (!catalog?.programmes?.some(p => p.id === programmeId)) return profileRecords;
          return profileRecords.filter(r => allowedHistory(catalog, r.courseId, programmeId));
        };
        const cleanedProfileFor = (prof: Profile, recs: AcademicResult[]) => {
          const nonCompleted = new Set(
            recs
              .filter((r) => ["failed", "in-progress"].includes(r.result) || (r.result === "unknown" && r.grade))
              .map((r) => r.courseId),
          );
          const newlyPassed = recs
            .filter(
              (r) =>
                r.result === "passed" &&
                (state.profile.courses.includes(r.courseId) ||
                  !state.academicRecords?.some(
                    (previous) =>
                      previous.courseId === r.courseId &&
                      previous.result === r.result &&
                      (previous.grade || null) === (r.grade || null),
                  )),
            )
            .map((r) => r.courseId);
          const cleanedCourses = [
            ...new Set([
              ...prof.courses.filter((id) => !nonCompleted.has(id)),
              ...newlyPassed,
            ]),
          ];
          const maxYear = Number(prof.year) || 1;
          const baseYears: Record<string, string> = { ...(prof.courseYears || {}) };
          for (const id of newlyPassed) {
            if (!baseYears[id]) {
              const inferred = Math.min(courseCodeYear(id) || maxYear, maxYear);
              baseYears[id] = String(Math.max(1, inferred));
            }
          }
          const cleanedYears =
            prof.courseYears !== undefined || newlyPassed.length > 0
              ? Object.fromEntries(
                  Object.entries(baseYears).filter(([id]) => cleanedCourses.includes(id)),
                )
              : undefined;
          return {
            ...prof,
            courses: cleanedCourses,
            ...(cleanedYears === undefined ? {} : { courseYears: cleanedYears }),
          };
        };
        if (profileRecordsDirty && sameProgramme && p) {
          const validRecords = filterRecords(p.programme);
          const cleaned = cleanedProfileFor(p, validRecords);
          next = await request("/api/academic-records", "PUT", {
            records: validRecords,
            ...(!profileDirty
              ? {
                  selection: {
                    courses: cleaned.courses,
                    ...(cleaned.courseYears === undefined ? {} : { courseYears: cleaned.courseYears }),
                  },
                }
              : {}),
            analyze: false,
            revision,
          });
          if (epoch !== identityEpoch.current) return;
          revision = next.revision;
          if (profileDirty) {
            setState(next);
            next = await request("/api/profile", "PUT", {
              ...body,
              profile: cleaned,
              analyze: false,
              revision,
            });
            if (epoch !== identityEpoch.current) return;
          }
        } else {
          const targetRecords = p ? filterRecords(p.programme) : [];
          const profilePayload =
            p
              ? { ...body, profile: cleanedProfileFor(p, targetRecords), analyze: false, revision }
              : { ...body, analyze: false, revision };
          next = await request(path, method, profilePayload);
          if (epoch !== identityEpoch.current) return;
          if (profileRecordsDirty) {
            setState(next);
            const validRecords = filterRecords(next.profile.programme);
            next = await request("/api/academic-records", "PUT", {
              records: validRecords,
              analyze: false,
              revision: next.revision,
            });
            if (epoch !== identityEpoch.current) return;
          }
        }
      } else {
        next = await request(path, method, { ...body, revision });
        if (epoch !== identityEpoch.current) return;
      }
      accept(next, catalog, path);
      options?.onSuccess?.();
      const planFailed =
        path === "/api/plan" && next.planStatus.startsWith("Awaiting refresh");
      const analysisUnavailable = path === "/api/analyze" && !next.analysis;
      const planNeedsRefresh = path === "/api/analyze" && next.analysis &&
        Object.keys(next.activities).length > 0 &&
        (next.planNeedsUpdate || next.planStatus.startsWith("Awaiting refresh"));
      const droppedFromPlan = path === "/api/plan"
        ? Object.keys(state.activities).filter(id => !Object.hasOwn(next.activities, id)).length : 0;
      const planFailureMessage = next.planStatus.replace(/^Awaiting refresh\s*[—-]\s*/, "Plan refresh failed. ");
      setFailed(planFailed || analysisUnavailable);
      setMessage(
        planFailed
          ? planFailureMessage
          : analysisUnavailable
            ? next.analysisStatus ||
              "Skill coverage is not available for this career yet."
            : planNeedsRefresh
                ? "Skill analysis updated. Refresh your Learning Plan to apply the latest results."
                : droppedFromPlan
                  ? `Learning plan updated. Removed ${droppedFromPlan} ${droppedFromPlan === 1 ? "activity that no longer closes" : "activities that no longer close"} a skill gap.`
                  : path === "/api/profile" && savedTimetable.length > 0 && !next.timetable.length
                    ? `Academic profile saved. Your ${planningSemester(next.semester, next.profile.currentSemester)} timetable is ready to fill in.`
                    : options?.successMessage || labels[path]?.[1] || "Changes saved.",
      );
      if (planNeedsRefresh) {
        setToastAction({ label: "Open Learning Plan", run: () => setTab(tabs[4]) });
      } else if (path === "/api/analyze" && tab === tabs[2] && next.recommendations.length) {
        setToastAction({ label: "Browse recommendations", run: () => { setMessage(""); setTab(tabs[3]); } });
      }
      if (
        !planFailed &&
        !analysisUnavailable &&
        (tab === tabs[1] || tab === tabs[0]) &&
        path === "/api/profile" &&
        !next.analysis &&
        (next.profile.careerId || next.profile.comparisonCareerId)
      ) {
        setToastAction({
          label: "Open Skill-Gap Analysis",
          run: () => {
            setMessage("");
            setToastAction(null);
            setTab(tabs[2]);
          },
        });
      }
      if (
        !planFailed &&
        !analysisUnavailable &&
        tab === tabs[4] &&
        path === "/api/activity" &&
        next.analysis
      ) {
        setToastAction({
          label: "View progress",
          run: () => {
            setMessage("");
            setToastAction(null);
            setTab(tabs[0]);
          },
        });
      }
      return true;
    } catch (error) {
      if (epoch !== identityEpoch.current) return;
      setFailed(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not save. Your saved records are preserved.",
      );
    } finally {
      if (activeAction.current?.token === token) {
        activeAction.current = null;
      }
      if (epoch === identityEpoch.current) {
        setBusy(false);
        options?.onFinally?.();
      }
    }
  }
  async function authenticate(event: FormEvent) {
    event.preventDefault();
    if (!firebaseAuth) return;
    setAuthSubmitting(true);
    setAuthError("");
    setFailed(false);
    setMessage("");
    try {
      if (register)
        await createUserWithEmailAndPassword(firebaseAuth, email, password);
      else await signInWithEmailAndPassword(firebaseAuth, email, password);
      setPassword("");
      setAuthError("");
    } catch (error) {
      setFailed(true);
      const code = (error as { code?: string }).code;
      const errText =
        code === "auth/email-already-in-use"
          ? "This email is already registered. Sign in instead."
          : code === "auth/weak-password"
            ? "Use a password with at least six characters."
            : "Unable to sign in. Check your email and password, then try again.";
      setAuthError(errText);
      setMessage(errText);
    } finally {
      setAuthSubmitting(false);
    }
  }
  const skill = (id: string) =>
    catalog?.skills.find((s) => s.id === id)?.name || id;
  const coursesById = useMemo(() => new Map(catalog?.courses.map(c => [c.id, c])), [catalog]);
  const resourcesById = useMemo(() => new Map(catalog?.resources.map(r => [r.id, r])), [catalog]);
  const item = (id: string) => coursesById.get(id) ?? resourcesById.get(id);
  const recordsById = new Map(recordsDraft.map(r => [r.courseId, r]));
  const courseKind = (id: string) =>
    resourcesById.has(id) ? "External course"
      : item(id)?.synthetic ? "Demo course" : "USM course";
  const effectiveCareerId = state?.profile.careerId || state?.profile.comparisonCareerId;
  const role = catalog?.careers.find((r) => r.id === effectiveCareerId);
  const target =
    (state?.profile.careerTitle || role?.name || "Career goal not set")
      .replace(/^(Software developer|Data analyst) \(sample\)$/, "$1");
  const programme = catalog?.programmes?.find(
    (p) => p.id === profile.programme,
  );
  const requirementsById = new Map(programme?.requirements.map(r => [r.courseId, r]));
  // Only coursework can fall back to another programme's suggested terms.
  const termsById = useMemo(() => new Map(catalog?.courses.map(course => {
    const evidence = course.planningEvidence || [];
    const own = evidence.find(e => e.programmeId === profile.programme)?.suggestedSemesters;
    return [course.id, {
      own: own ?? [],
      study: own ?? evidence.flatMap(e => e.suggestedSemesters),
    }];
  })), [catalog, profile.programme]);
  const programmeTerms = (id: string) => termsById.get(id)?.own ?? [];
  const studyTerms = (id: string) => termsById.get(id)?.study ?? [];
  const requiredCourses = (programme?.requirements || [])
    .filter(r => isCompulsory(r.category));
  const requiredIds = new Set(requiredCourses.map(r => r.courseId));
  const failedCompulsorySet = new Set(recordsDraft
    .filter(r => r.result === "failed" && requiredIds.has(r.courseId))
    .map(r => r.courseId));
  const requiredCoursePlacements = requiredCourses
    .flatMap(r => {
      const terms = programmeTerms(r.courseId);
      const term = terms.length === 1 ? terms[0] : null;
      if (!term || !profile.currentSemester) return [];
      const position = term.year * 2 + term.semester;
      const current = Number(profile.year) * 2 + Number(profile.currentSemester);
      return position <= current ? [{ id: r.courseId, year: String(term.year), semester: String(term.semester), current: position === current }] : [];
    });
  const placementById = new Map(requiredCoursePlacements.map(c => [c.id, c]));
  const currentRequiredIds = requiredCoursePlacements.filter(c => c.current).map(c => c.id);
  const savedProgramme = catalog?.programmes?.find(
    (p) => p.id === state?.profile.programme,
  );
  const [pickerYear, setPickerYear] = useState("1");
  const [pickerSemester, setPickerSemester] = useState<"all" | "1" | "2">("all");
  // Drop a skill filter once that skill is no longer missing.
  useEffect(() => {
    if (resourceSkill && state?.analysis && !state.analysis.missing.includes(resourceSkill)) setResourceSkill("");
  }, [resourceSkill, state?.analysis]);
  // Open the coursework list on the year being studied.
  useEffect(() => {
    if (state?.profile.year) setPickerYear(state.profile.year);
  }, [state?.profile.year]);
  // Saved selections supply an in-progress row until an academic result takes precedence.
  const savedCourseIds = new Set(Object.keys(state?.activities || {}).filter(id =>
    coursesById.has(id) && state?.activities[id] !== "Completed" && !profile.courses.includes(id)
  ));
  function courseCodeYear(courseId: string): number | null {
    const match = /^[A-Z]{3}([1-4])\d{2}$/i.exec(courseId.trim());
    return match ? Number(match[1]) : null;
  }
  function changeCourses(courses: string[], years = profile.courseYears || {}) {
    return {
      ...profile,
      courses,
      courseYears: Object.fromEntries(Object.entries(years).filter(([id]) => courses.includes(id))),
    };
  }
  const yearOf = (id: string) => {
    const savedYear = profile.courseYears?.[id];
    if (savedYear) return savedYear;
    const requiredYear = placementById.get(id)?.year;
    if (requiredYear) return requiredYear;
    const years = new Set(studyTerms(id).map(s => String(s.year)));
    if (years.size === 1) return [...years][0];
    const codeYear = courseCodeYear(id);
    return codeYear ? String(codeYear) : recordsById.has(id) || savedCourseIds.has(id) ? profile.year : "";
  };
  const studyYears = ["1", "2", "3", "4"].filter(year =>
    Number(year) <= Number(profile.year) || [...savedCourseIds, ...recordsById.keys()].some(id => yearOf(id) === year)
  );
  const selectedYear = studyYears.includes(pickerYear) ? pickerYear : profile.year;
  const [resultTarget, setResultTarget] = useState("");
  useEffect(() => {
    if (!resultTarget) return;
    const field = document.querySelector<HTMLSelectElement>(
      `select[aria-label="Grade or status for ${CSS.escape(resultTarget)}"]`
    );
    field?.focus({ preventScroll: true });
    field?.scrollIntoView({ block: "center" });
    setResultTarget("");
  }, [resultTarget]);

  function openCourseResult(id: string) {
    setTab(tabs[1], () => {
      setPickerYear(yearOf(id) || profile.year);
      setPickerSemester("all");
      setEditingCoursework(true);
      setResultTarget(id);
    });
  }
  const semesterOf = (id: string, year: string) => {
    const recorded = recordsById.get(id)?.semester?.match(/-([12])$/)?.[1];
    if (recorded) return recorded;
    const terms = new Set(studyTerms(id).filter(s => String(s.year) === year).map(s => String(s.semester)));
    return terms.size === 1 ? [...terms][0] : "";
  };
  const missingPreviousGradeIdsList = (() => {
    if (!profile.currentSemester) return [] as string[];
    const ids = new Set([
      ...placementById.keys(),
      ...profile.courses,
      ...recordsDraft.map((r) => r.courseId),
    ]);
    return [...ids]
      .filter((id) => {
        const record = recordsById.get(id);
        if (record?.grade || record?.result === "failed") return false;
        const required = placementById.get(id);
        if (required) return !required.current;
        const year = yearOf(id);
        const term = semesterOf(id, year);
        return (
          !!year &&
          (Number(year) < Number(profile.year) ||
            (year === profile.year && term === "1" && profile.currentSemester === "2"))
        );
      })
      .sort((a, b) => {
        const ya = yearOf(a) || "9";
        const yb = yearOf(b) || "9";
        if (ya !== yb) return ya.localeCompare(yb);
        const sa = semesterOf(a, ya) || "9";
        const sb = semesterOf(b, yb) || "9";
        if (sa !== sb) return sa.localeCompare(sb);
        return a.localeCompare(b);
      });
  })();
  const missingPreviousGradeIds = new Set(missingPreviousGradeIdsList);
  const selectedYearNum = Number(selectedYear);
  const courseOptions = (catalog?.courses || [])
    .filter(x => {
      if (!catalog?.programmes?.length) return true;
      if (x.synthetic) return x.programmeIds?.includes(profile.programme);
      return selectableElective(catalog, x.id, profile.programme);
    })
    .filter((x) => {
      if (x.synthetic) return programmeTerms(x.id).some(s => s.year === selectedYearNum);
      const codeYear = courseCodeYear(x.id);
      if (codeYear === null) return true;
      const category = requirementsById.get(x.id)?.category;
      const isElectiveInUpperYear =
        category === "field-elective" && (selectedYearNum === 3 || selectedYearNum === 4);
      return codeYear === selectedYearNum || isElectiveInUpperYear;
    })
    .filter((x) =>
      pickerSemester === "all" || semesterOf(x.id, selectedYear) === pickerSemester
    )
    .filter((x) =>
      `${x.id} ${x.name}`.toLowerCase().includes(search.trim().toLowerCase()),
    )
    .sort((a, b) => a.id.localeCompare(b.id));
  const a = state?.analysis;
  const analysisFeedback = (() => {
    const profileAction = (title: string, message: string, label = "Review academic profile") => ({title,message,label,run:false});
    if (state?.catalogueChanged)
      return profileAction("Review your academic details", "The course catalogue changed. Confirm your programme and completed courses before running analysis.");
    if (catalog?.programmes?.length && !state?.profile.programme)
      return profileAction("Complete your academic profile", "Select your programme and save your academic details before running analysis.");
    const goal = state?.profile.careerTitle?.trim() || role?.name;
    if (!goal)
      return profileAction("Set your target career", "Choose your programme, completed courses and target career on Academic Profile.");
    if (role && !role.skills.length)
      return profileAction("Career skills are not available yet", "This career has no sourced skill vocabulary yet. Choose a supported career or find an official profile.");
    if (role) {
      const completed = [...(state?.profile.courses || []), ...Object.keys(state?.activities || {}).filter(id => state?.activities[id] === "Completed")];
      if (completed.some(id => item(id)?.mappingStatus === "Pending review"))
        return profileAction("Course mappings need review", "Your profile is saved, but some completed learning still needs reviewed skill mappings.");
      return {title:"Ready to run analysis", message:`Your profile is saved. Run analysis using the skills for ${role.name}.`, label:"Run Analysis", run:true};
    }
    const source = state?.retrievedCareer;
    const currentSource = source?.verificationStatus === "source-checked" && state?.careerRetrievalOutcome === "source_checked" &&
      normalizeCareerTitle(state.careerRetrievalQuery) === normalizeCareerTitle(goal);
    if (currentSource && source.reviewStatus !== "approved")
      return profileAction("Career profile needs review", "Your academic profile is saved. The retrieved career profile needs approval before its skills can be used.", "Review career profile");
    if (currentSource && source.reviewStatus === "approved")
      return profileAction("Choose a comparison profile", "Your source profile is approved, but scoring for extracted profiles is not available yet. Select a supported related profile to run analysis.", "Choose related profile");
    const related = state?.relatedProfiles;
    if (related?.status === "ready" && related.profiles.length && normalizeCareerTitle(related.query) === normalizeCareerTitle(goal))
      return profileAction("Choose a related profile", `Your academic profile is saved. Select a related profile for “${goal}” so we know which skills to compare.`, "Choose related profile");
    return profileAction("Career skills are not available yet", `Your academic profile is saved, but “${goal}” has no selected skill profile. Find an official career profile or select a related profile to continue.`, "Find a career profile");
  })();
  const history =
    state?.snapshots.filter((x) => x.careerId === effectiveCareerId) || [];
  const completedIds = [...new Set([
    ...(state?.completedCourseIds || state?.profile.courses || []),
    ...Object.keys(state?.activities || {}).filter(id => state?.activities[id] === "Completed"),
  ])];
  const completedCount = completedIds.length;
  const activeAcademicRecordIds = (state?.academicRecords || [])
    .filter((record) => record.result === "in-progress")
    .map((record) => record.courseId);
  const ongoingCourseIds = new Set(activeAcademicRecordIds);
  const reviewCourses = [...new Set([
    ...(state?.profile.courses || []),
    ...activeAcademicRecordIds,
  ])]
    .map(item)
    .filter((course): course is Item => !!course);
  const reviewCourseLabel = (course: Item) =>
    `${course.id} — ${course.name}${ongoingCourseIds.has(course.id) ? " (In progress)" : ""}`;
  const reviewCourse =
    reviewCourses.find((course) => course.id === reviewCourseId) ||
    reviewCourses[0];
  const chartHistory = history.filter(
    (x, i) => !i || x.score !== history[i - 1].score,
  );
  const activeSemesterTerm = profile.currentSemester ??
    (/-([12])$/.exec(state?.semester || "")?.[1] as "1" | "2" | undefined);
  const timetableYearCourses = (catalog?.courses || []).filter(course =>
    programmeTerms(course.id).some(entry =>
      String(entry.year) === profile.year && String(entry.semester) === activeSemesterTerm),
  );
  const unspecifiedCourses = (catalog?.courses || []).filter(course =>
    !course.synthetic &&
    requirementsById.has(course.id) &&
    !programmeTerms(course.id).some(s => [1, 2].includes(s.semester)) &&
    !(state?.completedCourseIds || state?.profile.courses || []).includes(course.id));
  const courseChecks = (state?.recommendations || []).filter(
    (x) => x.kind === "course",
  );
  const activePlanningSemester = state ? planningSemester(state.semester, state.profile.currentSemester) : semester;
  const savedTimetable = state ? currentTimetable(state) : [];
  const canResetTimetable = sessions.length > 0 || savedTimetable.length > 0;
  // The profile sets the term, so only the academic year is chosen here.
  const semesterOptions = (() => {
    const [, year, term] = /^(\d{4})\/\d{2}-([12])$/.exec(activePlanningSemester) || [];
    const terms = state?.profile.currentSemester ? [state.profile.currentSemester] : term ? ["1", "2"] : [];
    const options = [-2, -1, 0, 1, 2].flatMap(offset => {
      const start = Number(year || 2026) + offset;
      return terms.map(t => `${start}/${String((start + 1) % 100).padStart(2, "0")}-${t}`);
    });
    return options.includes(activePlanningSemester) ? options : [activePlanningSemester, ...options];
  })();
  const profileDirty =
    !!state &&
    JSON.stringify(profileInputs(profile)) !==
      JSON.stringify(profileInputs(normaliseProfile(state.profile, catalog)));
  // Work already started or finished is not a selection to clear.
  const clearableSelection = selected.filter(id =>
    !["In Progress", "Completed"].includes(state?.activities[id] || ""));
  function clearSelection() {
    const previous = selected;
    const removesSaved = clearableSelection.some(id => state && Object.hasOwn(state.activities, id));
    setSelected(selected.filter(id => !clearableSelection.includes(id)));
    setFailed(false);
    setMessage(removesSaved
      ? "Selection cleared. Save to remove these from your Learning Plan."
      : "Selection cleared.");
    setToastAction({ label: "Undo", undo: true, run: () => {
      setSelected(previous);
      setMessage("");
      setToastAction(null);
    } });
  }
  const timetableDirty =
    !!state &&
    (semester !== activePlanningSemester ||
      canonicalTimetable(sessions) !== canonicalTimetable(savedTimetable));
  // An older timetable still under another term can be saved for this one as it is.
  const canSaveTimetable = timetableDirty ||
    (!!state && savedTimetable.length > 0 && state.semester !== activePlanningSemester);
  const selectionsDirty =
    !!state &&
    JSON.stringify([...selected].sort()) !==
    JSON.stringify(Object.keys(state.activities).sort());
  const entryDirty =
    sessionFormOpen &&
    JSON.stringify(canonicalSession(entry)) !==
    JSON.stringify(
      canonicalSession(
        editingSession === null ? blankSession() : sessions[editingSession],
      ),
    );
  const dirty = profileDirty || timetableDirty || selectionsDirty || entryDirty || Object.values(learningDirty).some(Boolean);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const recommendations = (state?.recommendations || []).filter(
    (x) => !resourceSkill || x.addressed?.includes(resourceSkill),
  );
  const planIds = state?.activitySummary?.ids || Object.keys(state?.activities || {});
  const remainingPlanIds = planIds.filter(id => state?.activities[id] !== "Completed" && item(id));
  const nextId = remainingPlanIds.find(id => state?.activities[id] === "In Progress") || remainingPlanIds[0];
  const completedPlanCourses = new Set(state?.completedCourseIds || state?.profile.courses || []);
  const isPlanItemComplete = (id: string) =>
    completedPlanCourses.has(id) || state?.activities[id] === "Completed";
  const planItems = [...new Set([...planIds, ...activeAcademicRecordIds])]
    .flatMap(id => {
      const course = coursesById.get(id);
      if (course) return [{ ...course, kind: "course" }];
      const resource = resourcesById.get(id);
      return resource ? [{ ...resource, kind: "external" }] : [];
    });
  const trackItems = planItems.filter(x => !isPlanItemComplete(x.id));
  const courseCategories: Record<string, string> = {
    core: "Core courses",
    specialisation: "Specialisation courses",
    "field-elective": "Field electives",
  };
  const planMatches = a?.careerId === role?.id ? state?.nlpMappings?.courses : undefined;
  const completedActivities = planItems.filter(x => isPlanItemComplete(x.id))
    .map((x): CompletedActivity => {
      const date = state?.activityCompletedAt?.[x.id];
      const matched = role?.source ? (planMatches?.[x.id] || []).map(match => match.skillId) : x.skills;
      return {
        id: x.id,
        name: x.name,
        detail: x.kind === "course" ? x.id : x.provider || "External course",
        date: date && dateLabel(date),
        skills: a ? [...new Set(matched)].filter(id => role?.skills.includes(id)).map(skill) : [],
        external: x.kind === "external",
        removable: !!state?.activities[x.id] && (x.kind === "external" || !completedPlanCourses.has(x.id)),
        url: x.url,
      };
    })
    .sort((x, y) => (state?.activityCompletedAt?.[y.id] || "").localeCompare(state?.activityCompletedAt?.[x.id] || ""));
  const selectedRecommendationCount = selected.filter((id) =>
    state?.recommendations.some((x) => x.id === id),
  ).length;
  const preview = selectionPreview(
    a && a.careerId === effectiveCareerId ? a.missing : null,
    selected.filter(id => state?.activities[id] !== "Completed"),
    [...(state?.recommendations || []), ...(state?.ongoingPlanOptions || [])],
  );
  const unavailableSelectionCount = selected.filter(id => !item(id)).length;
  const planNeedsRefresh = !!state && (
    state.planNeedsUpdate || state.planStatus.startsWith("Awaiting refresh")
  );
  function warnings(checks: Conflict[] = [], checkSemester = activePlanningSemester) {
    return checks.filter(isComparedCheck).map((c, i) => (
      <div
        className={`schedule-status ${c.overlaps.length ? "is-conflict" : "is-clear"}`}
        key={`${c.group}-${i}`}
      >
        <Icon
          name={
            c.overlaps.length
              ? "alert"
              : "check"
          }
        />
        <div>
          <strong>
            {checkSemester} · Group {c.group}: {c.status}
          </strong>
          {c.overlaps.map((text) => (
            <p key={text}>{text}</p>
          ))}
        </div>
      </div>
    ));
  }
  function details(x: Item) {
    return (
      <details className="resource-details" open>
        <summary>Details — {x.name}</summary>
        <div className="detail-body">
          <p>{x.description}</p>
          {!!x.matches?.length && <details><summary>Why this learning matched</summary>{x.matches.map((m,i)=><div key={i}><strong>{skill(m.skillId)} · {m.method === 'phrase' ? 'Phrase match' : 'Semantic match'}</strong><blockquote>{m.evidence}</blockquote></div>)}</details>}
          <dl className="metadata">
            <div>
              <dt>Skills</dt>
              <dd>
                {(role?.source ? [...new Set((planMatches?.[x.id] || []).map(match => match.skillId))] : x.skills).map(skill).join(", ") ||
                  (!a ? "Run Skill-Gap Analysis to see matching skills" : "No matching career skills")}
              </dd>
            </div>
            {x.kind !== "external" && <div>
              <dt>Prerequisites</dt>
              <dd>
                {x.prerequisiteStatus === "Not transcribed"
                  ? "Not verified yet"
                  : x.prerequisites
                    .map((id) => item(id)?.name || id)
                    .join(", ") || "None listed"}
              </dd>
            </div>}
          </dl>
          {!!x.unmet?.length && (
            <p className="inline-warning">
              Not yet completed: {x.unmet.join(", ")}
            </p>
          )}
          {x.outcomes?.map((outcome, i) => (
            <blockquote key={i}>{outcome}</blockquote>
          ))}
          <p className="source">Source: {x.source}</p>
        </div>
      </details>
    );
  }
  function closeSession() {
    if (timetableResetting) return;
    setSessionFormOpen(false);
    setEditingSession(null);
    setSessionError("");
    sessionAdd.current?.focus({ preventScroll: true });
  }
  function openSession(index: number | null = null, anchor?: AnchorRect) {
    if (timetableResetting) return;
    setSessionAnchor(anchor);
    setEditingSession(index);
    const nextEntry = index !== null ? { ...sessions[index] }
      : tab === tabs[4] && planCourseKey ? { ...blankSession(), course: planCourseKey, group: "Self-study" }
      : blankSession();
    setEntry(nextEntry);
    setEntryColor(courseColors[normalizeCourseName(nextEntry.course)] || "purple");
    setSessionError("");
    setSessionFormOpen(true);
  }
  function saveSession(event: FormEvent) {
    event.preventDefault();
    if (timetableResetting) return;
    if (entry.end <= entry.start) {
      setSessionError("End time must be later than start time.");
      return;
    }
    const value = { ...entry, course: entry.course.trim(), group: entry.group.trim() };
    if (!value.course) {
      setSessionError("Enter a course code or name.");
      return;
    }
    if (sessions.some((session, index) =>
      index !== editingSession && slotsOverlap(session, value)
    )) {
      setSessionError("This time overlaps an existing session. Choose a free time.");
      return;
    }
    const nextColors = { ...courseColors, [normalizeCourseName(value.course)]: entryColor };
    setCourseColors(nextColors);
    try {
      localStorage.setItem("laluan-timetable-colors", JSON.stringify(nextColors));
    } catch {
      // ignore storage quota errors
    }
    setSessions(
      editingSession === null
        ? [...sessions, value]
        : sessions.map((s, i) => (i === editingSession ? value : s)),
    );
    closeSession();
    setEntry(blankSession());
  }
  const canonicalRecords = (rows: AcademicResult[] = []) =>
    JSON.stringify(
      [...rows]
        .map((r) => ({
          courseId: r.courseId,
          result: r.result,
          grade: r.grade || null,
          semester: r.semester || null,
        }))
        .sort((a, b) => a.courseId.localeCompare(b.courseId)),
    );
  const savedRecordsVersion = canonicalRecords(state?.academicRecords || []);
  useEffect(() => {
    setRecordsDraft(state?.academicRecords || []);
  }, [savedRecordsVersion, profileResetVersion]);
  const recordsDirty = !!state && canonicalRecords(recordsDraft) !== savedRecordsVersion;
  useEffect(() => {
    reportLearningDirty("records", recordsDirty);
    return () => reportLearningDirty("records", false);
  }, [recordsDirty, reportLearningDirty]);
  useEffect(() => {
    reportLearningDirty("profile", profileDirty);
    return () => reportLearningDirty("profile", false);
  }, [profileDirty, reportLearningDirty]);
  useEffect(() => {
    reportLearningDirty("timetable", timetableDirty);
    return () => reportLearningDirty("timetable", false);
  }, [timetableDirty, reportLearningDirty]);
  function updateCourseRecord(courseId: string, patch: Partial<AcademicResult>) {
    setRecordsDraft((previous) => {
      const existing = previous.find((r) => r.courseId === courseId) || { courseId, result: "unknown", grade: null, semester: null };
      return [...previous.filter((r) => r.courseId !== courseId), { ...existing, ...patch }];
    });
    if (patch.result === "passed") {
      const inferredYear = yearOf(courseId);
      setProfile((prev) => {
        if (prev.courses.includes(courseId)) return prev;
        const nextCourses = [...prev.courses, courseId];
        const nextYears =
          inferredYear || prev.courseYears?.[courseId]
            ? prev.courseYears
            : { ...(prev.courseYears || {}), [courseId]: selectedYear };
        return {
          ...prev,
          courses: nextCourses,
          ...(nextYears === undefined ? {} : { courseYears: nextYears }),
        };
      });
    }
  }
  const unconfirmedCount = (profile?.courses || []).filter(
    (id) => !recordsDraft.some((r) => r.courseId === id && r.result !== "unknown"),
  ).length;
  const entryDuration = durationHours(entry.start, entry.end);
  const entryClassOverlaps = entry.start && entry.end && entry.end > entry.start
    ? sessions.filter((s, idx) => idx !== editingSession && slotsOverlap(s, entry))
    : [];
  function renderSessionEditor() {
    if (!state || !catalog || !sessionFormOpen) return null;
    const planning = tab === tabs[4];
    return (
      <section ref={sessionEditor} className="panel session-editor session-popover" role="dialog" aria-label="Session editor"
        style={sessionPosition}
        onKeyDown={event => { if (event.key === "Escape" && !timetableResetting && !confirmation) closeSession(); }}>
        <div className="panel-heading">
          <h2>
            {editingSession === null ? (planning ? "Add study time" : "Add a class") : planning ? "Edit time" : "Edit class"}
          </h2>
          <div className="strip-actions">
            {entryDuration > 0 && (
              <span className="code-chip">{entryDuration.toFixed(1)} h / wk</span>
            )}
            <button
              type="button"
              className="icon-button"
              aria-label="Close session editor"
              disabled={timetableResetting}
              onClick={closeSession}
            >
              <Icon name="close" />
            </button>
          </div>
        </div>
        <form className="session-form" onSubmit={saveSession}>
          <TimetableCoursePicker
            inputRef={sessionCourse}
            value={entry.course}
            disabled={timetableResetting}
            onChange={(nextCourse) => {
              setEntry({ ...entry, course: nextCourse });
              const existing = courseColors[normalizeCourseName(nextCourse)];
              if (existing) setEntryColor(existing);
            }}
            choices={(() => {
                const seen = new Set<string>();
                const choices: { value: string; label: string }[] = [];
                const addChoice = (value: string, label: string) => {
                  const key = value.toLowerCase();
                  if (seen.has(key)) return;
                  seen.add(key);
                  choices.push({ value, label });
                };
                for (const c of timetableYearCourses) {
                  addChoice(c.id, `Y${profile.year}S${activeSemesterTerm}${c.synthetic ? " demo" : ""} · ${c.name}`);
                }
                for (const c of unspecifiedCourses) {
                  addChoice(c.id, `Semester unspecified · ${c.name}`);
                }
                const chosenIds = new Set([
                  ...Object.keys(state.activities).filter(id => state.activities[id] !== "Completed"),
                  ...((!state.planCareerId || state.planCareerId === effectiveCareerId)
                    ? state.plan.map(row => row.id)
                    : []),
                ]);
                for (const c of catalog.courses) {
                  if (chosenIds.has(c.id) && !state.profile.courses.includes(c.id)) {
                    addChoice(c.id, `Chosen elective/course · ${c.name}`);
                  }
                }
                for (const r of catalog.resources) {
                  if (chosenIds.has(r.id) && state.activities[r.id] !== "Completed") {
                    addChoice(r.name, `External · ${r.provider || r.id}`);
                  }
                }
                return choices;
            })()}
          />
          <label>
            {planning ? "Type" : "Class group"}
            <input
              maxLength={30}
              placeholder={planning ? "Self-study" : "e.g. L1 / T2"}
              disabled={timetableResetting}
              value={entry.group}
              onChange={(e) => setEntry({ ...entry, group: e.target.value })}
            />
          </label>
          <label>
            Day
            <select
              disabled={timetableResetting}
              value={entry.day}
              onChange={(e) => setEntry({ ...entry, day: e.target.value })}
            >
              {weekdays.map((day) => (
                <option key={day}>{day}</option>
              ))}
              {entry.day && !weekdays.includes(entry.day) && (
                <option key={entry.day}>{entry.day}</option>
              )}
            </select>
          </label>
          <label>
            Start
            <input
              type="time"
              required
              disabled={timetableResetting}
              value={entry.start}
              onChange={(e) => setEntry({ ...entry, start: e.target.value })}
            />
          </label>
          <label>
            End
            <input
              type="time"
              required
              disabled={timetableResetting}
              aria-invalid={!!sessionError || entryClassOverlaps.length > 0}
              aria-describedby={sessionError ? "session-error" : undefined}
              value={entry.end}
              onChange={(e) => setEntry({ ...entry, end: e.target.value })}
            />
          </label>
          <div className="session-color-field">
            <span className="session-color-label">Course colour</span>
            <div
              className="color-swatch-row"
              role="radiogroup"
              aria-label="Course colour"
            >
              {sessionColors.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  role="radio"
                  aria-checked={entryColor === c.id}
                  aria-label={c.label}
                  title={c.label}
                  disabled={timetableResetting}
                  className="color-swatch"
                  style={{ backgroundColor: c.swatch }}
                  onClick={() => setEntryColor(c.id)}
                >
                  {entryColor === c.id && (
                    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
                    </svg>
                  )}
                </button>
              ))}
            </div>
          </div>
          {entryClassOverlaps.length > 0 && (
            <p className="field-error" role="alert">
              Overlaps existing class: {entryClassOverlaps.map((s) => `${s.course} (${s.start}–${s.end})`).join(", ")}.
            </p>
          )}
          {sessionError && (
            <p id="session-error" className="field-error" role="alert">
              {sessionError}
            </p>
          )}
          <div className="actions">
            <button className="button button-primary" disabled={timetableResetting || entryClassOverlaps.length > 0}>
              {editingSession === null ? "Add to timetable" : "Update class"}
            </button>
            {editingSession !== null && (
              <button
                type="button"
                className="button button-quiet button-danger"
                disabled={timetableResetting}
                onClick={() => {
                  setSessions(sessions.filter((_, idx) => idx !== editingSession));
                  closeSession();
                }}
              >
                Delete
              </button>
            )}
            <button type="button" className="button button-quiet" disabled={timetableResetting} onClick={closeSession}>
              Cancel
            </button>
          </div>
        </form>
        <p className="panel-note">
          {planning ? "Save the timetable to keep this time." : "Enter lectures, tutorials and labs separately. Save the timetable to sync with Recommendations and Learning Plan."}
        </p>
      </section>
    );
  }
  function saveTimetable() {
    void action("/api/timetable", "PUT", { semester, timetable: sessions });
  }
  function requestTimetableReset() {
    const originEpoch = identityEpoch.current;
    if (!state || busy || timetableResetting || activeAction.current?.epoch === originEpoch || !canResetTimetable) return;
    openConfirmation({
      title: "Reset timetable?",
      message: "This permanently removes every class and study time, and any unsaved timetable changes. Your academic records and learning progress stay the same.",
      confirmLabel: "Reset timetable",
      destructive: true,
      run: () => {
        if (originEpoch !== identityEpoch.current) return;
        void action("/api/timetable", "PUT", { semester: activePlanningSemester, timetable: [] }, undefined, {
          pendingLabel: "Resetting timetable…",
          successMessage: "Timetable reset successfully.",
          onStart: () => setTimetableResetting(true),
          onSuccess: () => {
            setSessionFormOpen(false);
            setEditingSession(null);
            setSessionError("");
            setEntry(blankSession());
            setEntryColor("purple");
            setTimetableResetVersion((version) => version + 1);
          },
          onFinally: () => setTimetableResetting(false),
        });
      },
    });
  }
  function renderSchedulePanel() {
    const planning = tab === tabs[4];
    const scheduleHours = sessions.reduce((sum, session) => sum + durationHours(session.start, session.end), 0);
    return (
      <section className="panel sketch-host timetable-schedule-panel">
        <BackgroundSketch
          variant="skilltree"
          placement="top-right"
        />
        <div className="panel-heading">
          <h2>{planning ? "Your week" : "Weekly schedule"}</h2>
          <span className="badge">
            {sessions.length} {sessions.length === 1 ? "session" : "sessions"} · {scheduleHours.toFixed(1)} h / wk
          </span>
        </div>
        <div className="timetable-toolbar">
          <div className="timetable-semester-controls">
            {planning ? (
              <span className="inline-label">Semester <strong>{semester}</strong></span>
            ) : (
              <label className="inline-label">
                Semester
                <select aria-label="Semester" value={semester} disabled={timetableResetting} onChange={(e) => setSemester(e.target.value)}>
                  {semesterOptions.map(option => <option key={option}>{option}</option>)}
                </select>
              </label>
            )}
            {timetableView === "week" && <div ref={setGridToolbarTarget} className="timetable-grid-toolbar-target" />}
          </div>
          <div className="actions">
            <div className="segmented" role="group" aria-label="Timetable view">
              <button type="button" aria-pressed={timetableView === "week"} onClick={() => setTimetableView("week")}>Week</button>
              <button type="button" aria-pressed={timetableView === "list"} onClick={() => setTimetableView("list")}>List</button>
            </div>
            <button type="button" className="button button-secondary" ref={sessionAdd} disabled={timetableResetting} onClick={() => sessionFormOpen ? closeSession() : openSession()}>
              <Icon name="plus" /> {planning ? "Add time" : "Add class"}
            </button>
          </div>
        </div>
        {timetableView === "week" ? (
          <TimetableGrid
            sessions={sessions}
            toolbarTarget={gridToolbarTarget}
            courseColors={courseColors}
            resetVersion={timetableResetVersion}
            disabled={timetableResetting}
            preserveSelection={Boolean(confirmation) || timetableResetting}
            onEdit={(index, anchor) => openSession(index, anchor)}
            onSelect={(range, anchor) => {
              openSession(null, anchor);
              setEntry(current => ({ ...current, ...range }));
            }}
          />
        ) : !sessions.length ? (
          <p>{planning ? "Select Week to plan your study time, or click Add time above." : "Select Week to plan your first class on the grid, or click Add class above."}</p>
        ) : (
          <ul className="session-list">
            {sessions.map((s, i) => (
              <li key={i}>
                <div
                  className="session-day"
                  data-color={courseColors[normalizeCourseName(s.course)] || "purple"}
                >
                  <strong>{s.day.slice(0, 3)}</strong>
                  <span>{s.start}</span>
                </div>
                <div className="session-description">
                  <strong>{s.course}</strong>
                  <span>
                    Group {s.group || "—"} · {s.start}–{s.end} ({durationHours(s.start, s.end).toFixed(1)} h)
                  </span>
                </div>
                <div className="session-actions">
                  <button
                    type="button"
                    className="button button-quiet"
                    aria-label={`Edit session ${i + 1}`}
                    disabled={timetableResetting}
                    onClick={event => openSession(i, event.currentTarget.getBoundingClientRect())}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="button button-quiet"
                    aria-label={`Remove session ${i + 1}`}
                    disabled={timetableResetting}
                    onClick={() => setSessions(sessions.filter((_, j) => j !== i))}
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    );
  }
  // Warn before leaving a career that has saved work; the API stores it in history.
  function confirmCareerSwitch(nextId: string, to: string, run: (keepInProgress: boolean) => void, keepsTimetable = true) {
    if (!state || !catalog || !effectiveCareerId || nextId === effectiveCareerId) return run(true);
    const registered = new Set(activeAcademicRecordIds);
    const unfinished = Object.entries(state.activities)
      .filter(([id, status]) => status !== "Completed" && !registered.has(id));
    const score = history.at(-1)?.score ?? null;
    if (!unfinished.length && score === null) return run(true);
    setCareerSwitch({
      from: role?.name || target,
      to,
      scored: !!nextId,
      completed: completedCount,
      score,
      unstarted: unfinished.filter(([, status]) => status === "Pending").length,
      keepsTimetable,
      inProgress: unfinished.filter(([, status]) => status === "In Progress").map(([id]) => item(id)?.name || id),
      returning: state.careerHistory?.find(row => row.careerId === nextId)?.activities.length || 0,
      run,
    });
  }
  function renderHistory() {
    if (!state || !catalog) return null;
    const counted = (id: string) => Object.entries(state.analysis?.sources || {})
      .filter(([, sources]) => sources.some(source => source.id === id)).map(([id]) => skill(id));
    const fullDate = (value?: string) => value
      ? new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "";
    const removed = (state.learningHistory || []).filter(row => row.removedAt);
    const recorded = new Map((state.learningHistory || []).map(row => [row.id, row]));
    const courses = [
      ...completedIds.map(id => ({ id, date: state.activityCompletedAt?.[id], year: state.profile.courseYears?.[id], removed: false })),
      ...removed.map(row => ({ id: row.id, date: row.completedAt, year: undefined, removed: true })),
    ].sort((x, y) => (y.date || "").localeCompare(x.date || "") || (y.year || "").localeCompare(x.year || "") || x.id.localeCompare(y.id))
      .map((row): CompletedRow => {
        const usm = catalog.courses.some(course => course.id === row.id) || recorded.get(row.id)?.kind === "course";
        return {
          id: row.id,
          name: item(row.id)?.name || recorded.get(row.id)?.name || row.id,
          group: !usm ? "External courses" : row.year ? `Year ${row.year}` : "Year not recorded",
          code: usm ? row.id : undefined,
          date: fullDate(row.date) || undefined,
          skills: row.removed ? [] : counted(row.id),
          removed: row.removed,
        };
      })
      // Newest year first, then courses without a year, then external courses.
      .sort((x, y) => Number(x.group.startsWith("External")) - Number(y.group.startsWith("External")) ||
        Number(x.group === "Year not recorded") - Number(y.group === "Year not recorded") ||
        y.group.localeCompare(x.group));
    const seriesIds = [...new Set([
      ...(effectiveCareerId ? [effectiveCareerId] : []),
      ...[...(state.careerHistory || [])].reverse().map(row => row.careerId),
      ...[...state.snapshots].reverse().map(row => row.careerId),
    ])].filter(id => catalog.careers.some(row => row.id === id));
    const careers = seriesIds.map((id): CareerRow => {
      const series = state.snapshots.filter(row => row.careerId === id);
      const saved = state.careerHistory?.find(row => row.careerId === id);
      const current = id === effectiveCareerId;
      const first = series[0], last = series.at(-1);
      const start = fullDate(first?.date), end = fullDate(saved?.endedAt || last?.date);
      return {
        id, current,
        name: catalog.careers.find(row => row.id === id)!.name,
        period: !first ? "Not analysed yet" : current ? `Since ${start}` : start === end ? start : `${start} – ${end}`,
        score: !first || !last ? "" : first.score === last.score ? `${last.score}%` : `${first.score}% → ${last.score}%`,
        saved: saved?.activities || [],
      };
    });
    return (
      <LearningHistory
        courses={courses}
        careers={careers}
        careerName={role?.name || "your career"}
        analysed={!!state.analysis}
        busy={busy}
        onAnalyse={() => setTab(tabs[2])}
        onSwitch={id => {
          if (profileDirty) {
            setFailed(true);
            setMessage("Save or undo your Academic Profile changes before switching career.");
            return;
          }
          const name = catalog.careers.find(row => row.id === id)!.name;
          const { comparisonCareerId: _comparison, ...saved } = state.profile;
          confirmCareerSwitch(id, name, keepInProgress =>
            void action("/api/profile", "PUT", { profile: { ...saved, careerId: id, careerTitle: name }, keepInProgress, fromHistory: true }));
        }}
      />
    );
  }
  function renderStudyPlanner() {
    if (!state || !catalog) return null;
    const planned = Object.keys(state.activities).filter(id => state.activities[id] !== "Completed");
    const courses: PlanCourse[] = [...catalog.courses, ...catalog.resources]
      .filter(item => planned.includes(item.id) && !state.profile.courses.includes(item.id))
      .map(item => {
        const external = !catalog.courses.some(course => course.id === item.id);
        const key = external ? item.name : item.id;
        return {
          id: item.id, key, name: item.name, kind: courseKind(item.id), external,
          hoursThisWeek: sessions.filter(row => normalizeCourseName(row.course) === normalizeCourseName(key))
            .reduce((sum, row) => sum + durationHours(row.start, row.end), 0),
        };
      });
    const study = state.planning || { weeks: 14, otherCredits: null, blocks: [], estimates: {}, readyExternal: [] };
    const ledger = state.creditLedger;
    const credits = ledger ? ledger.planned + (study.otherCredits ?? 0) : 0;
    const limit = ledger?.creditWarningThreshold;
    return (
      <StudyPlanner
        courses={courses}
        selectedKey={planCourseKey}
        onSelect={setPlanCourseKey}
        busy={busy}
        creditWarning={limit && credits > limit
          ? `Your planned workload exceeds Laluan.ai’s suggested semester limit of ${limit} credits by ${credits - limit}.`
          : null}
        dirty={canSaveTimetable}
        onSave={() => saveTimetable()}
        schedule={<>{renderSessionEditor()}{renderSchedulePanel()}</>}
      />
    );
  }
  function renderTimetableSection() {
    const timetableChecks = courseChecks.map(course =>
      state?.timetableCourses?.find(item => item.id === course.id) ?? course
    ).filter(course => course.conflicts?.some(isComparedCheck));
    const timetableConflicts = timetableChecks.filter(course =>
      course.conflicts?.some(check => check.overlaps.length)
    );
    if (!state || !catalog) return null;
    return (
      <section
        id="semester-timetable"
        className="embedded-timetable timetable-section session-host"
        aria-labelledby="semester-timetable-heading"
      >
        <div className="embedded-section-head">
          <div>
            <h2 id="semester-timetable-heading">Semester timetable</h2>
          </div>
          <div className="timetable-save-actions">
            {timetableDirty && <span className="save-state unsaved" role="status">Unsaved timetable changes</span>}
            <button
              ref={sessionReset}
              type="button"
              data-timetable-reset-trigger="true"
              className="button button-secondary button-danger-outline"
              disabled={busy || timetableResetting || !canResetTimetable}
              aria-label="Reset timetable"
              onClick={requestTimetableReset}
            >
              Reset timetable
            </button>
            <button
              type="button"
              className="button button-primary"
              disabled={busy || timetableResetting || !canSaveTimetable}
              onClick={() => saveTimetable()}
            >
              Save timetable
            </button>
          </div>
        </div>
        {renderSessionEditor()}
        <div className="timetable-layout">
          <TimetableCourseChecklist
            unspecified={unspecifiedCourses}
            courses={timetableYearCourses.filter(course => requiredIds.has(course.id))}
            year={profile.year}
            semesterTerm={activeSemesterTerm}
            programme={programme?.name || profile.programme}
            sessions={sessions}
            saved={savedTimetable}
          />
          <div className="timetable-split">
            {renderSchedulePanel()}
            {timetableChecks.length > 0 && (
              <section
                className={`panel sketch-host timetable-checks-panel${timetableConflicts.length ? " has-conflicts" : ""}`}
                aria-label="Timetable conflict checks"
              >
                <BackgroundSketch
                  variant="deskclock"
                  placement="bottom-right"
                />
                <div className="panel-heading">
                  <h2>Recommendation checks</h2>
                  <span className={`badge${timetableConflicts.length ? " badge-danger" : ""}`}>
                    {timetableConflicts.length}{" "}
                    {timetableConflicts.length === 1 ? "conflict" : "conflicts"}
                  </span>
                </div>
                {timetableConflicts.length > 0 && (
                  <div className="timetable-clash-alert" role="alert">
                    <Icon name="alert" />
                    <div>
                      <strong>
                        {timetableConflicts.length}{" "}
                        {timetableConflicts.length === 1
                          ? "course clashes"
                          : "courses clash"}{" "}
                        with your timetable
                      </strong>
                      <p>
                        Conflicting courses are pinned at the top so you can compare times against your weekly schedule.
                      </p>
                    </div>
                  </div>
                )}
                {timetableDirty && (
                  <p className="inline-warning">Save your timetable to update these checks.</p>
                )}
                <div className="timetable-checks-list">
                  {!sessions.length && (
                    <div className="timetable-empty-hint">
                      <Icon name="calendar" />
                      <p>
                        Add your current semester classes to automatically detect clashes with recommended USM electives and study blocks.
                      </p>
                    </div>
                  )}
                  {[...timetableChecks]
                    .sort((a, b) => {
                      const rank = (item: Item) =>
                        item.conflicts?.some((c) => c.overlaps.length)
                          ? 0
                          : item.conflicts?.some((c) => c.status === "No conflict detected")
                            ? 1
                            : 2;
                      return rank(a) - rank(b) || a.id.localeCompare(b.id);
                    })
                    .map((x) => {
                      const hasClash = Boolean(x.conflicts?.some((c) => c.overlaps.length));
                      return (
                        <div
                          className={`check-result${hasClash ? " is-conflict" : ""}`}
                          key={x.id}
                        >
                          <div className="check-result-head">
                            <h3>
                              <span className="code-chip">{x.id}</span> {x.name}
                            </h3>
                            {hasClash && (
                              <span className="badge badge-danger">Clash</span>
                            )}
                          </div>
                          {warnings(x.conflicts, state.semester)}
                        </div>
                      );
                    })}
                </div>
              </section>
            )}
          </div>
        </div>
      </section>
    );
  }
  return (
    <div className={`app-shell${!state ? " login-screen" : ""}`}>
      {careerSwitch && <CareerSwitchDialog change={careerSwitch} onClose={() => setCareerSwitch(null)} />}
      {confirmation&&<ConfirmDialog title={confirmation.title} message={confirmation.message} confirmLabel={confirmation.confirmLabel} destructive={confirmation.destructive} busy={busy} onCancel={()=>setConfirmation(null)} onConfirm={()=>{const pending=confirmation;setConfirmation(null);if(!pending||pending.epoch!==identityEpoch.current||busy||activeAction.current?.epoch===identityEpoch.current)return;pending.run();}}/>}
      {completedModalTab && state && catalog && (() => {
        const savedRecordMap = new Map(
          (state.academicRecords || []).map((r) => [r.courseId, r]),
        );
        const completedUsmIds = state.completedCourseIds ?? state.profile.courses;
        const usmEntries: CompletedUsmEntry[] = completedUsmIds
          .map((id) => {
            const course = catalog.courses.find((c) => c.id === id);
            if (!course) return null;
            const rec = savedRecordMap.get(id);
            const mapped = state.nlpMappings?.courses?.[id]?.map((m) => m.skillId) || [];
            const year = state.profile.courseYears?.[id] || yearOf(id);
            const category = savedProgramme?.requirements.find((r) => r.courseId === id)?.category;
            return {
              id,
              name: course.name,
              description: course.description,
              credits: course.credits,
              synthetic: course.synthetic,
              grade: rec?.grade || null,
              year,
              category,
              skills: [...new Set(mapped.length ? mapped : course.skills)],
              outcomes: course.outcomes || [],
              source: course.source,
            } as CompletedUsmEntry;
          })
          .filter((entry): entry is CompletedUsmEntry => entry !== null)
          .sort((a, b) => (a.year || "9").localeCompare(b.year || "9") || a.id.localeCompare(b.id));
        const externalEntries: CompletedExternalEntry[] = Object.entries(state.activities)
          .filter(([id, status]) => status === "Completed" && catalog.resources.some((r) => r.id === id))
          .map(([id]) => {
            const res = catalog.resources.find((r) => r.id === id)!;
            const mapped = state.nlpMappings?.courses?.[id]?.map((m) => m.skillId) || [];
            return {
              id,
              name: res.name,
              description: res.description,
              provider: res.provider || "External platform",
              durationHours: res.durationHours,
              completedAt: state.activityCompletedAt?.[id],
              url: res.url,
              skills: [...new Set(mapped.length ? mapped : res.skills)],
              source: res.source,
            } as CompletedExternalEntry;
          })
          .sort((a, b) => (b.completedAt || "").localeCompare(a.completedAt || "") || a.name.localeCompare(b.name));
        return (
          <CompletedCoursesModal
            activeTab={completedModalTab}
            onTabChange={setCompletedModalTab}
            usmCourses={usmEntries}
            externalCourses={externalEntries}
            skillName={skill}
            formatDate={(iso) => dateLabel(iso)}
            onOpenAcademicProfile={() => setTab(tabs[1])}
            onOpenLearningPlan={() => setTab(tabs[4])}
            onClose={() => setCompletedModalTab(null)}
          />
        );
      })()}
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <aside className={`sidebar${navigationOpen ? " is-open" : ""}`}>
        <div className="sidebar-heading">
          <a
            className="brand"
            href="#main"
            aria-label="laluan.ai home"
            onClick={() => {
              setTab(tabs[0]);
              setNavigationOpen(false);
            }}
          >
            laluan<span>.ai</span>
          </a>
          {state && catalog && (
            <button
              className="navigation-toggle"
              aria-expanded={navigationOpen}
              aria-controls="workspace-navigation"
              onClick={() => setNavigationOpen(!navigationOpen)}
            >
              <Icon name={navigationOpen ? "close" : "menu"} />
              {navigationOpen ? "Close menu" : "Menu"}
            </button>
          )}
        </div>
        {state && catalog && (
          <nav id="workspace-navigation" aria-label="Workspace sections">
            {tabs.map((name, i) => (
              <button
                key={name}
                aria-current={tab === name ? "page" : undefined}
                className={tab === name ? "active" : ""}
                onClick={() => {
                  setTab(name);
                  setNavigationOpen(false);
                }}
              >
                <Icon name={icons[i]} />
                <span>{name}</span>
              </button>
            ))}
          </nav>
        )}
        {(user || state) && (
          <div className="account-block">
            <div className="avatar" aria-hidden="true">
              {user?.email?.slice(0, 2).toUpperCase() || <Icon name="user" />}
            </div>
            <div className="account-copy">
              <strong>Student account</strong>
              <span title={user?.email || ""}>{user?.email || "Student"}</span>
            </div>
            {user && (
              <button
                className="sign-out"
                aria-label="Sign out"
                title="Sign out"
                disabled={busy}
                onClick={async () => {
                  try {
                    if (firebaseAuth) await signOut(firebaseAuth);
                  } catch {
                    setFailed(true);
                    setMessage("Unable to sign out. Please try again.");
                  }
                }}
              >
                <Icon name="logout" />
              </button>
            )}
          </div>
        )}
      </aside>
      <main className="page" id="main">
        {!state && (busy || !authReady) && (
          <section className="panel loading-panel state-card state-card--loading" role="status" aria-live="polite">
            <span className="state-icon-badge" aria-hidden="true">
              <Icon name="clock" />
            </span>
            <div className="state-loading-copy">
              <h1>Loading your workspace</h1>
              <p className="muted">Fetching your academic profile, skill coverage, and semester schedule.</p>
            </div>
            <div className="skeleton-stack" aria-hidden="true">
              <div className="skeleton" />
              <div className="skeleton medium" />
              <div className="skeleton short" />
            </div>
          </section>
        )}
        {!state && !busy && authReady && (
          <section className="panel auth-panel sketch-host">
            <BackgroundSketch variant="notebook" placement="top-left" />
            <BackgroundSketch variant="graduation" placement="bottom-right" />
            <div className="auth-header">
              <span className="auth-brand" aria-hidden="true">
                laluan<span>.ai</span>
              </span>
              <div className="page-heading">
                <Icon name={config?.authRequired && !user ? "profile" : "alert"} />
                <h1>
                  {config?.authRequired && !user
                    ? register
                      ? "Create your account"
                      : "Sign in"
                    : "Connect to your workspace"}
                </h1>
              </div>
              {config?.authRequired && firebaseAuth && !user && (
                <p className="auth-subtitle">
                  {register
                    ? "Start tracking your USM coursework, career skill coverage, and weekly study plan."
                    : "Sign in to access your saved USM coursework, skill analysis, and semester timetable."}
                </p>
              )}
            </div>
            {config?.authRequired && firebaseAuth && !user ? (
              <form className="auth-form" onSubmit={authenticate}>
                {authError && (
                  <div className="state-banner state-banner--error" role="alert">
                    <Icon name="alert" />
                    <span>{authError}</span>
                  </div>
                )}
                <label>
                  Email
                  <input
                    type="email"
                    autoComplete="email"
                    placeholder="student@student.usm.my"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>
                <label>
                  Password
                  <input
                    type="password"
                    minLength={6}
                    required
                    autoComplete={
                      register ? "new-password" : "current-password"
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  {register && (
                    <small className="field-hint">Use at least 6 characters</small>
                  )}
                </label>
                <div className="actions auth-actions">
                  <button
                    className="button button-primary"
                    disabled={authSubmitting}
                  >
                    {authSubmitting
                      ? register
                        ? "Creating account…"
                        : "Signing in…"
                      : register
                        ? "Create account"
                        : "Sign in"}
                  </button>
                  <button
                    className="button button-quiet"
                    type="button"
                    disabled={authSubmitting}
                    onClick={() => {
                      setRegister(!register);
                      setAuthError("");
                      setMessage("");
                    }}
                  >
                    {register
                      ? "Already registered? Sign in"
                      : "Create a student account"}
                  </button>
                </div>
              </form>
            ) : (
              <div className="empty-state state-card state-card--error" role="alert">
                <span className="state-icon-badge is-error" aria-hidden="true">
                  <Icon name="alert" />
                </span>
                <h2>{user ? "Workspace could not load" : "Connection unavailable"}</h2>
                <p>
                  {user
                    ? "Your account is signed in, but the workspace could not load. Check the connection and retry."
                    : config?.authRequired
                    ? "Sign-in is unavailable. Please contact the project team."
                    : "Unable to connect to the server. Check that the app is running and try again."}
                </p>
                <button
                  className="button button-primary"
                  disabled={busy}
                  onClick={() => void load()}
                >
                  Retry connection
                </button>
              </div>
            )}
          </section>
        )}
        {state && catalog && (
          <div className="content" aria-busy={busy}>
            <header className="page-header sketch-host">
              <BackgroundSketch
                variant={tabSketches[tabs.indexOf(tab)] || "compass"}
                placement="header-right"
              />
              <div>
                <div className="page-heading">
                  <Icon name={icons[tabs.indexOf(tab)]} />
                  <h1 ref={heading} tabIndex={-1}>
                    {tab}
                  </h1>
                </div>
                <p className="page-meta">
                  {savedProgramme?.name ||
                    state.profile.programme ||
                    "Programme not selected"}
                  <span className="meta-separator">/</span>
                  {activePlanningSemester}
                </p>
              </div>
              <div className="header-actions">
                {tab === tabs[1] && (
                  <>
                    <span
                      className={`save-state ${profileDirty || recordsDirty ? "unsaved" : ""}`}
                    >
                      {profileDirty || recordsDirty ? "Unsaved changes" : "Up to date"}
                    </span>
                    <button
                      className="button button-primary"
                      form="academic-profile"
                      disabled={
                        busy ||
                        (!!catalog.programmes?.length && !profile.programme)
                      }
                    >
                      Save profile
                    </button>
                    <button type="button" className="button button-quiet" disabled={busy} onClick={() => {
                      openConfirmation({ title: 'Reset academic profile?', message: 'This clears your academic details, results, career choices, analysis, course and career history, learning plan, timetable, study availability, goals and practice history. You will stay signed in.', confirmLabel: 'Reset profile', run: () => void action('/api/profile/reset', 'POST') });
                    }}>Reset profile</button>
                  </>
                )}
                {tab === tabs[2] && (
                  <button
                    className="button button-primary"
                    disabled={busy || !role?.skills.length}
                    onClick={() => void action("/api/analyze", "POST")}
                  >
                    Run Analysis <Icon name="analysis" />
                  </button>
                )}
                {tab === tabs[3] && (
                  <>
                  <button
                    type="button"
                    className="button button-secondary"
                    disabled={busy || !role?.skills.length}
                    onClick={() => void action("/api/analyze", "POST", { regeneratePlan: false })}
                  >
                    Refresh recommendations
                  </button>
                  <button
                    className="button button-primary"
                    disabled={
                      busy || !selectionsDirty
                    }
                    onClick={() =>
                      void action("/api/activities", "PUT", { ids: selected })
                    }
                  >
                    Save selected activities
                    {selectedRecommendationCount > 0 && (
                      <span className="button-count">
                        {selectedRecommendationCount}
                      </span>
                    )}
                  </button>
                  </>
                )}
                {tab === tabs[4] && (
                  <>
                  <button
                    type="button"
                    className="button button-quiet"
                    onClick={() => setTab(tabs[3])}
                  >
                    Add learning <Icon name="plus" />
                  </button>
                  <button
                    className="button button-primary"
                    disabled={busy || !a || !Object.keys(state.activities).length}
                    title={
                      !a
                        ? "Complete skill analysis first"
                        : !config?.geminiConfigured
                          ? "Refresh using the local preview"
                          : undefined
                    }
                    onClick={() =>
                      void action("/api/plan", "POST", {
                        mode: config?.geminiConfigured ? "gemini" : "local",
                        savedRecommendationsOnly: true,
                      })
                    }
                  >
                    Refresh learning plan <Icon name="plan" />
                  </button>
                  </>
                )}
              </div>
            </header>
            {tab === tabs[4] && a && planNeedsRefresh && planIds.length > 0 && (
              <p className="inline-warning" role="status">
                Your plan is out of date. Select Refresh learning plan to update it.
              </p>
            )}
            {a && selectionsDirty && (tab === tabs[0] || tab === tabs[4]) && (
              <section className="panel context-note" role="status">
                <Icon name="recommendations" />
                <div>
                  <p>You changed your course selection in Recommendations but have not saved it.</p>
                  <button type="button" className="button button-quiet" onClick={() => setTab(tabs[3])}>
                    Review selection <Icon name="arrow" />
                  </button>
                </div>
              </section>
            )}
            {state.profile.comparisonCareerId && role && <section className="panel comparison-context">
              <dl className="metadata">
                <div><dt>Career goal</dt><dd>{target}</dd></div>
                <div><dt>Comparison profile</dt><dd>{role.name}</dd></div>
              </dl>
              <p>Scores and recommendations use this profile’s skills.</p>
            </section>}
            {profileDirty && tab !== tabs[1] && (
              <section className="panel context-note">
                <Icon name="profile" />
                <div>
                  <p>
                    Your academic profile has unsaved edits. Results still use
                    your saved selections.
                  </p>
                  <button
                    className="button button-quiet"
                    onClick={() => setTab(tabs[1])}
                  >
                    Review changes <Icon name="arrow" />
                  </button>
                </div>
              </section>
            )}
            {tab === tabs[0] && (() => {
              // First-semester students have no completed courses yet.
              const profileReady = Boolean(state.profile.programme && (state.profile.courses.length || state.profile.currentSemester));
              const setupStepsDone = [
                profileReady,
                Boolean(effectiveCareerId || state.profile.careerTitle),
                Boolean(a),
                Boolean(planIds.length),
              ].filter(Boolean).length;
              return (
              <>
                <details
                  className="panel getting-started sketch-host"
                  open={setupStepsDone < 4}
                  aria-label="Getting started checklist"
                >
                  <summary className="getting-started-summary">
                    <div>
                      <h2>Getting started</h2>
                      <span className="muted">
                        {setupStepsDone === 4
                          ? "All 4 workspace setup steps are complete."
                          : "Follow these steps to set up your USM profile, skill analysis, and learning plan."}
                      </span>
                    </div>
                    <span className={`badge ${setupStepsDone === 4 ? "badge-success" : ""}`}>
                      {setupStepsDone} / 4 ready
                    </span>
                  </summary>
                  <BackgroundSketch
                    variant="notebook"
                    placement="bottom-right"
                    className="bg-sketch--soft"
                  />
                  <ol className="getting-started-steps">
                    <li className={profileReady ? "is-done" : ""}>
                      <span className="step-num">1</span>
                      <div>
                        <strong>Set programme, courses &amp; timetable</strong>
                        <p>Choose your USM programme, completed courses, and weekly classes.</p>
                      </div>
                      <button type="button" className="button button-quiet step-action" onClick={() => setTab(tabs[1])}>
                        Academic Profile <Icon name="arrow" />
                      </button>
                    </li>
                    <li className={effectiveCareerId || state.profile.careerTitle ? "is-done" : ""}>
                      <span className="step-num">2</span>
                      <div>
                        <strong>Choose target career</strong>
                        <p>Pick a Malaysian ICT profile or search for a related role.</p>
                      </div>
                      <button type="button" className="button button-quiet step-action" onClick={() => setTab(tabs[1])}>
                        Set career <Icon name="arrow" />
                      </button>
                    </li>
                    <li className={a ? "is-done" : ""}>
                      <span className="step-num">3</span>
                      <div>
                        <strong>Run skill-gap analysis</strong>
                        <p>Match your completed course outcomes against career skills.</p>
                      </div>
                      <button type="button" className="button button-quiet step-action" onClick={() => setTab(tabs[2])}>
                        Analyse skills <Icon name="arrow" />
                      </button>
                    </li>
                    <li className={planIds.length ? "is-done" : ""}>
                      <span className="step-num">4</span>
                      <div>
                        <strong>Build learning plan</strong>
                        <p>Add electives or external resources and schedule your study weeks.</p>
                      </div>
                      <button type="button" className="button button-quiet step-action" onClick={() => setTab(tabs[4])}>
                        Learning Plan <Icon name="arrow" />
                      </button>
                    </li>
                  </ol>
                </details>
                <section
                  className="summary-strip"
                  aria-label="Learning summary"
                >
                  <button
                    type="button"
                    className="summary-stat-button"
                    onClick={() => setCompletedModalTab("usm")}
                  >
                    <span>Completed USM courses</span>
                    <strong>
                      {state.completedCourseIds?.length ?? state.profile.courses.length}
                      <small className="summary-stat-link">
                        View list <Icon name="arrow" />
                      </small>
                    </strong>
                  </button>
                  <button
                    type="button"
                    className="summary-stat-button"
                    onClick={() => setCompletedModalTab("external")}
                  >
                    <span>Completed external courses</span>
                    <strong>
                      {
                        Object.entries(state.activities).filter(
                          ([id, status]) => status === "Completed" && catalog.resources.some((r) => r.id === id),
                        ).length
                      }
                      <small className="summary-stat-link">
                        View list <Icon name="arrow" />
                      </small>
                    </strong>
                  </button>
                  <div>
                    <span>Career skills covered</span>
                    <strong>
                      {a
                        ? `${a.covered.length} / ${a.required}`
                        : "Awaiting analysis"}
                      {a && <small>{a.missing.length} left to learn</small>}
                    </strong>
                  </div>
                  <div>
                    <span>Activities in progress</span>
                    <strong>
                      {
                        new Set([
                          ...activeAcademicRecordIds,
                          ...Object.keys(state.activities).filter(id => state.activities[id] === "In Progress"),
                        ]).size
                      }
                    </strong>
                  </div>
                </section>
                <section className="panel overview-hero-card sketch-host">
                  <BackgroundSketch
                    variant="compass"
                    placement="top-right"
                    className="bg-sketch--soft"
                  />
                  <div className="overview-hero-grid">
                    <div className="overview-hero-readiness readiness-panel">
                      <div className="panel-heading">
                        <h2>{state.profile.comparisonCareerId ? role?.name : target}</h2>
                        <Icon name="analysis" />
                      </div>
                      <p className="score-label">Career Readiness Score</p>
                      <strong
                        className={`score ${!a ? "score-unavailable" : ""}`}
                      >
                        {a ? `${a.score}%` : !role ? "Unavailable" : history.length ? "Needs update" : "Not analysed yet"}
                      </strong>
                      <p>
                        {a
                          ? `${a.covered.length} of ${a.required} career skills covered · ${a.missing.length} left to learn`
                          : analysisFeedback.message}
                      </p>
                      {a && (
                        <div className="coverage-track">
                          <span
                            style={{ transform: `scaleX(${a.score / 100})` }}
                          />
                        </div>
                      )}
                      <button
                        className="button button-quiet"
                        onClick={() => setTab(tabs[2])}
                      >
                        {a ? "See skills left to learn" : "Open Skill-Gap Analysis"} <Icon name="arrow" />
                      </button>
                      {a && (
                        <p className="panel-note">
                          Based on recorded learning, not tested ability. Last
                          calculated {dateLabel(a.date, true)}.
                        </p>
                      )}
                    </div>
                    <div className="overview-hero-trend">
                      <div className="panel-heading">
                        <h2>Your progress</h2>
                        <span className="badge">
                          {chartHistory.length > 1
                            ? `${chartHistory.length} milestones`
                            : "Baseline"}
                        </span>
                      </div>
                      {chartHistory.length > 0 ? (
                        <svg
                          className="progress-chart"
                          viewBox="0 0 800 185"
                          role="img"
                          aria-label="Recorded skill coverage over time, for the selected career"
                        >
                          <title>Recorded skill coverage for {role?.name || target}</title>
                          <desc>
                            {chartHistory
                              .map((x) => `${dateLabel(x.date)}: ${x.score}%`)
                              .join("; ")}
                          </desc>
                          <defs>
                            <linearGradient
                              id="progress-area-fill"
                              x1="0"
                              y1="0"
                              x2="0"
                              y2="1"
                            >
                              <stop
                                offset="0%"
                                stopColor="var(--purple)"
                                stopOpacity="0.14"
                              />
                              <stop
                                offset="100%"
                                stopColor="var(--purple)"
                                stopOpacity="0"
                              />
                            </linearGradient>
                          </defs>
                          {[0, 25, 50, 75, 100].map((n) => (
                            <g key={n}>
                              <line
                                x1="44"
                                y1={148 - n * 1.28}
                                x2="784"
                                y2={148 - n * 1.28}
                              />
                              <text x="0" y={152 - n * 1.28}>
                                {n}%
                              </text>
                            </g>
                          ))}
                          {chartHistory.length > 1 && <polygon
                            fill="url(#progress-area-fill)"
                            points={`44,148 ${chartHistory
                              .map(
                                (h, i) =>
                                  `${44 + (i * 740) / Math.max(1, chartHistory.length - 1)},${148 - h.score * 1.28}`,
                              )
                              .join(" ")} 784,148`}
                          />}
                          <polyline
                            fill="none"
                            stroke="var(--purple)"
                            strokeWidth="2.4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            points={chartHistory
                              .map(
                                (h, i) =>
                                  `${44 + (i * 740) / Math.max(1, chartHistory.length - 1)},${148 - h.score * 1.28}`,
                              )
                              .join(" ")}
                          />
                          {chartHistory.map((h, i) => {
                            const isLatest = i === chartHistory.length - 1;
                            return (
                              <circle
                                key={i}
                                cx={44 + (i * 740) / Math.max(1, chartHistory.length - 1)}
                                cy={148 - h.score * 1.28}
                                r={isLatest ? 5 : 3.75}
                                fill={isLatest ? "var(--gold)" : "var(--purple)"}
                                stroke={isLatest ? "var(--deep)" : "#ffffff"}
                                strokeWidth="2"
                              >
                                <title>
                                  {dateLabel(h.date)}: {h.score}%
                                </title>
                              </circle>
                            );
                          })}
                          <text x="44" y="176">
                            {dateLabel(chartHistory[0].date)}
                          </text>
                          {chartHistory.length > 1 && (
                            <text x="784" y="176" textAnchor="end">
                              {dateLabel(chartHistory.at(-1)!.date)}
                            </text>
                          )}
                          <text className="progress-chart-score" textAnchor={chartHistory.length > 1 ? "end" : "start"}
                            x={chartHistory.length > 1 ? 784 : 56} y={138 - chartHistory.at(-1)!.score * 1.28}>
                            {chartHistory.at(-1)!.score}%
                          </text>
                        </svg>
                      ) : (
                        <div className="baseline">
                          <strong>
                            {a ? `${a.score}%` : "Not calculated"}
                          </strong>
                          <p>
                            {analysisFeedback.message}
                          </p>
                        </div>
                      )}
                      {chartHistory.length === 1 && (
                        <p className="panel-note">This is your starting point. Complete a course and your progress will show here.</p>
                      )}
                      {history.length > 0 && (
                        <details className="resource-details">
                          <summary>Recent changes</summary>
                          <ol className="milestones">
                            {history
                              .slice(-5)
                              .reverse()
                              .map((h, i) => (
                                <li key={i}>
                                  <span>
                                    <strong>{h.reason}</strong>
                                    <time>{dateLabel(h.date, true)}</time>
                                  </span>
                                  <span className="badge">
                                    {h.score}% · {h.covered}{" "}
                                    {h.covered === 1 ? "skill" : "skills"}
                                  </span>
                                </li>
                              ))}
                          </ol>
                        </details>
                      )}
                    </div>
                  </div>
                </section>
                <section className="panel overview-next sketch-host" aria-labelledby="next-step-heading">
                  <BackgroundSketch
                    variant="roadmap"
                    placement="bottom-right"
                    className="bg-sketch--soft"
                  />
                  <div>
                    <h2 id="next-step-heading">Next step</h2>
                    <p>
                      {!a
                        ? analysisFeedback.message
                        : nextId
                        ? <>{item(nextId)!.name} <span className="muted">· {courseKind(nextId)} · {state.activities[nextId] || "Pending"} · {remainingPlanIds.length} left in your plan</span></>
                        : a.missing.length ? "Choose a course that covers one of your missing skills."
                          : "Your recorded learning covers every skill for this career."}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="button button-primary"
                    onClick={() => setTab(!a ? (analysisFeedback.run ? tabs[2] : tabs[1]) : nextId ? tabs[4] : a.missing.length ? tabs[3] : tabs[2])}
                  >
                    {!a ? (analysisFeedback.run ? "Open Skill-Gap Analysis" : "Open Academic Profile") : nextId ? "Open Learning Plan" : a.missing.length ? "Browse recommendations" : "Open Skill-Gap Analysis"} <Icon name="arrow" />
                  </button>
                </section>
                {renderHistory()}
              </>
              );
            })()}
            {tab === tabs[1] && (
              <>
              <form
                id="academic-profile"
                onSubmit={(e) => {
                  e.preventDefault();
                  const nextSemester = semesterAfterProfile(state.semester, state.profile, profile);
                  // Changing semester clears the timetable, so its edits need no saving.
                  const startsSemester = nextSemester !== activePlanningSemester;
                  const clearsTimetable = startsSemester && (canResetTimetable || entryDirty);
                  if (!startsSemester && (timetableDirty || entryDirty)) {
                    setFailed(true);
                    setMessage("Save your timetable changes before saving your academic profile.");
                    document.getElementById("semester-timetable")?.scrollIntoView({ behavior: "smooth", block: "start" });
                    return;
                  }
                  const missing = missingPreviousGradeIdsList;
                  if (!profile.currentSemester || missing.length) {
                    setGradeValidationAttempted(true);
                    setEditingCoursework(true);
                    setPickerYear(missing.length ? yearOf(missing[0]) || profile.year : profile.year);
                    setPickerSemester("all");
                    setFailed(true);
                    setMessage(!profile.currentSemester ? "Select your current semester before saving." :
                      `Enter grades for previous semesters before saving (${missing.join(", ")}).`);
                    return;
                  }
                  setGradeValidationAttempted(false);
                  const sameGoal = normalizeCareerTitle(profile.careerTitle) === normalizeCareerTitle(state.profile.careerTitle);
                  const save = () => confirmCareerSwitch(
                    profile.careerId || (sameGoal && state.profile.comparisonCareerId) || "",
                    profile.careerTitle?.trim() || "no career goal",
                    keepInProgress => void action("/api/profile", "PUT", { profile, keepInProgress }),
                    !clearsTimetable,
                  );
                  if (!clearsTimetable) return save();
                  openConfirmation({
                    title: `Start ${nextSemester}?`,
                    message: `This permanently removes your ${activePlanningSemester} timetable, including study time and unsaved changes, so you can plan ${nextSemester}. Your academic records and learning progress stay the same.`,
                    confirmLabel: "Change semester",
                    destructive: true,
                    run: save,
                  });
                }}
              >
                {state.catalogueChanged && (
                  <div className="panel context-note" role="status">
                    <Icon name="profile" />
                    <p>
                      The course catalogue has changed. Choose your 2026/27
                      programme and completed courses. Your previous records
                      have been retained.
                    </p>
                  </div>
                )}
                <div className="profile-workspace">
                  <section className="panel sketch-host--clip">
                    <div className="bg-sketch-clip" aria-hidden="true">
                      <BackgroundSketch
                        variant="graduation"
                        placement="bottom-right"
                        className="bg-sketch--soft"
                      />
                    </div>
                    <div className="panel-heading">
                      <h2>Degree &amp; goal</h2>
                    </div>
                    <div className="profile-form-stack">
                      <label>
                        Programme
                        {catalog.programmes?.length ? (
                          <select
                            required
                            value={profile.programme}
                            onChange={(e) => {
                              const programmeId = e.target.value;
                              setSearch("");
                              setProfile({
                                ...changeCourses(profile.courses.filter(id => allowedHistory(catalog, id, programmeId))),
                                programme: programmeId,
                              });
                            }}
                          >
                            <option value="">Select a programme</option>
                            {catalog.programmes.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name} ({p.academicYear})
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            maxLength={120}
                            value={profile.programme}
                            onChange={(e) =>
                              setProfile({
                                ...profile,
                                programme: e.target.value,
                              })
                            }
                          />
                        )}
                      </label>
                      <div className="year-pills-group" role="group" aria-label="Current year of study">
                        <span className="year-pills-label">Current year of study</span>
                        <div className="year-pills">
                          {["1", "2", "3", "4"].map((y) => (
                            <button
                              key={y}
                              type="button"
                              aria-pressed={profile.year === y}
                              className={profile.year === y ? "year-pill active" : "year-pill"}
                              onClick={() => setProfile({ ...profile, year: y, currentSemester: profile.currentSemester ?? "1" })}
                            >
                              Year {y}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="year-pills-group" role="group" aria-label="Current semester of study">
                        <span className="year-pills-label">Current semester of study</span>
                        <div className="year-pills">
                          {(["1", "2"] as const).map(term => (
                            <button key={term} type="button"
                              disabled={!profile.year}
                              aria-pressed={profile.currentSemester === term}
                              className={profile.currentSemester === term ? "year-pill active" : "year-pill"}
                              onClick={() => setProfile({ ...profile, currentSemester: term })}>
                              Semester {term}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
<CareerPicker
                      careers={catalog.careers}
                      value={profile.careerTitle || ""}
                      onChange={(careerTitle, careerId) =>
                        setProfile({ ...profile, careerTitle, careerId,
                          comparisonCareerId: normalizeCareerTitle(careerTitle) === normalizeCareerTitle(profile.careerTitle) ? profile.comparisonCareerId : undefined })
                      }
                    />
                    {!profile.careerId && profile.careerTitle?.trim() && (
                      <>
                        {!profile.comparisonCareerId && (
                          <p className="panel-note">
                            This career can be saved. Skill analysis will be
                            available when its required skills are added to the
                            catalogue.
                          </p>
                        )}
                        <div className="career-action-row">
                          <button
                            type="button"
                            className="button button-secondary"
                            disabled={busy}
                            onClick={() =>
                              void action("/api/career/retrieve", "POST", {
                                careerTitle: profile.careerTitle?.trim(),
                              })
                            }
                          >
                            Find official career profile{" "}
                            <Icon name="recommendations" />
                          </button>
                        </div>
                      </>
                    )}
                    {!profile.careerId && state.relatedProfiles &&
                      normalizeCareerTitle(state.relatedProfiles.query) === normalizeCareerTitle(profile.careerTitle) &&
                      <RelatedProfiles result={state.relatedProfiles} careers={catalog.careers} skills={catalog.skills}
                        noVerifiedSource={state.careerRetrievalOutcome === "no_source_found" &&
                          normalizeCareerTitle(state.careerRetrievalQuery) === normalizeCareerTitle(profile.careerTitle)}
                        selected={profile.comparisonCareerId} busy={busy}
                        onRetry={() => void action("/api/career/related", "POST", {careerTitle: profile.careerTitle?.trim()})}
                        onSelect={careerId => confirmCareerSwitch(careerId, catalog.careers.find(row => row.id === careerId)?.name || "this career",
                          keepInProgress => void action("/api/career/comparison", "POST", {profile, careerId, keepInProgress}))} />}
                    {profile.comparisonCareerId && <div className="panel-note">
                      <p>Selected profile: <strong>{catalog.careers.find(career => career.id === profile.comparisonCareerId)?.name}</strong></p>
                      <button type="button" className="button button-quiet" disabled={busy}
                        onClick={() => confirmCareerSwitch("", "no comparison profile", keepInProgress => void action("/api/career/comparison", "POST", {profile, careerId: "", keepInProgress}))}>Remove comparison profile</button>
                    </div>}
                    {!profile.careerId && state.careerRetrievalQuery &&
                      normalizeCareerTitle(profile.careerTitle) === normalizeCareerTitle(state.careerRetrievalQuery) &&
                      !(state.careerRetrievalOutcome === "no_source_found" && state.relatedProfiles &&
                        normalizeCareerTitle(state.relatedProfiles.query) === normalizeCareerTitle(profile.careerTitle)) &&
                      ["needs_confirmation", "no_source_found"].includes(state.careerRetrievalOutcome || "") && (
                        <div className="panel-note" role="status">
                          <p>{state.careerRetrievalStatus}</p>
                          {!!state.careerSourceCandidates?.length && <>
                            <p>These are different occupations. Choose one only if it matches your goal.</p>
                            <div className="actions">{state.careerSourceCandidates.map(candidate => (
                              <button key={candidate.code} type="button" className="button button-secondary" disabled={busy}
                                onClick={() => void action("/api/career/retrieve", "POST", {
                                  careerTitle: profile.careerTitle?.trim(), sourceCode: candidate.code,
                                })}>Use {candidate.title}</button>
                            ))}</div>
                          </>}
                        </div>
                    )}
                    {!profile.careerId && state.retrievedCareer?.verificationStatus === "source-checked" &&
                      state.careerRetrievalOutcome === "source_checked" &&
                      (normalizeCareerTitle(profile.careerTitle) === normalizeCareerTitle(state.retrievedCareer.canonicalTitle) ||
                        normalizeCareerTitle(profile.careerTitle) === normalizeCareerTitle(state.careerRetrievalQuery)) && (
                      <div className="panel-note">
                        <p><strong>{state.retrievedCareer.canonicalTitle}</strong></p>
                        <p role="status">{state.retrievedCareer.reviewStatus === "approved"
                          ? "Source checked and reviewed."
                          : state.retrievedCareer.reviewStatus === "rejected" ? "This profile was rejected during review."
                          : state.retrievedCareer.verificationStatus === "source-checked"
                          ? "Official source checked. Awaiting human review before analysis."
                          : "This older profile has no verified source. Find an official profile before using it."}
                          {state.careerRetrievalCached ? " Loaded from the shared catalogue." : ""}</p>
                        {state.retrievedCareer.sources?.map(source => (
                          <p key={source.url}><a href={source.url} target="_blank" rel="noreferrer">{source.provider} · {source.occupationCode} · {source.occupationTitle}</a></p>
                        ))}
                        <details><summary>Review source evidence</summary>
                          <ul>{state.retrievedCareer.skills.map(skill => (
                            <li key={skill.id}><strong>{skill.name}</strong>
                              {skill.evidence?.map(evidence => <p key={evidence.statementIndex}>{evidence.quote}</p>)}
                            </li>
                          ))}</ul>
                        </details>
                      </div>
                    )}
                        {profile.careerId &&
                          !catalog.careers.find((x) => x.id === profile.careerId)
                            ?.skills.length && (
                            <p className="panel-note">
                              This career can be saved. Skill analysis will be available
                              when its required skills are added to the catalogue.
                            </p>
                          )}
                      </div>
                    </div>
                  </section>
                  <section className={`panel sketch-host--clip${editingCoursework ? " coursework-panel-editing" : ""}`}>
                    <div className="bg-sketch-clip" aria-hidden="true">
                      <BackgroundSketch
                        variant="books"
                        placement="bottom-right"
                        className="bg-sketch--soft"
                      />
                    </div>
                    <div className="panel-heading">
                      <h2>Completed coursework &amp; results</h2>
                      <div className="strip-actions">
                        {editingCoursework && (profileDirty || recordsDirty) && (
                          <button
                            type="button"
                            className="button button-quiet coursework-edit-toggle"
                            disabled={busy}
                            onClick={discardUnsavedChanges}
                          >
                            Discard changes
                          </button>
                        )}
                        <button
                          type="button"
                          className="button button-secondary coursework-edit-toggle"
                          disabled={busy}
                          aria-pressed={editingCoursework}
                          onClick={() => setEditingCoursework((prev) => !prev)}
                        >
                          {editingCoursework ? "Done" : "Edit"}
                        </button>
                      </div>
                    </div>
                    <dl className="planning-totals coursework-credits-strip">
                      <div>
                        <dt>Passed credits</dt>
                        <dd>{state.creditLedger?.earned || 0}</dd>
                      </div>
                      <div>
                        <dt>Planned credits</dt>
                        <dd>{state.creditLedger?.planned || 0}</dd>
                      </div>
                      {unconfirmedCount > 0 && (
                        <div>
                          <dt>Unconfirmed results</dt>
                          <dd>{unconfirmedCount}</dd>
                        </div>
                      )}
                    </dl>
                    {!!(state.creditLedger?.demoEarned || state.creditLedger?.demoPlanned) && (
                      <p className="panel-note">Synthetic demo credits · {state.creditLedger.demoEarned || 0} passed · {state.creditLedger.demoPlanned || 0} planned. Excluded from USM credits.</p>
                    )}
                    {(editingCoursework || Number(profile.year) > 1 || profile.courses.length > 0 || savedCourseIds.size > 0) && (
                      <div className="coursework-toolbar">
                      {editingCoursework && <details
                        className="course-picker"
                        ref={picker}
                        onToggle={(e) => {
                          if (!e.currentTarget.open) setSearch("");
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Escape") {
                            e.currentTarget.open = false;
                            e.currentTarget.querySelector("summary")?.focus();
                          }
                        }}
                      >
                        <summary>
                          + Add course
                        </summary>
                        <div className="course-picker-panel">
                          <label>
                            Search Year {selectedYear} course code or name
                            <div className="search-field">
                              <Icon name="search" />
                              <input
                                type="search"
                                value={search}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") e.preventDefault();
                                }}
                                onChange={(e) => setSearch(e.target.value)}
                              />
                            </div>
                          </label>
                          <div className="course-list">
                            {!courseOptions.length && (
                              <p>
                                No Year {selectedYear}{pickerSemester !== "all" ? ` Semester ${pickerSemester}` : ""} courses found.{" "}
                                {profile.programme ||
                                  !catalog.programmes?.length
                                  ? "Try another code, name, or study year."
                                  : "Select your programme first."}
                              </p>
                            )}
                            {courseOptions.map((x) => {
                              const existing = recordsById.get(x.id);
                              const completed = profile.courses.includes(x.id);
                              return (
                              <label className="check-row" key={x.id}>
                                <input
                                  type="checkbox"
                                  checked={completed || !!existing}
                                  disabled={completed || !!existing?.grade || existing?.result === "passed" || existing?.result === "failed"}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      const current = selectedYear === profile.year &&
                                        semesterOf(x.id, selectedYear) === profile.currentSemester;
                                      updateCourseRecord(x.id, { result: current ? "in-progress" : "unknown" });
                                    } else {
                                      setRecordsDraft(rows => rows.filter(r => r.courseId !== x.id));
                                    }
                                  }}
                                />
                                <span>
                                  <strong>{x.id}</strong> {x.name}
                                  {catalog.programmes?.length && (
                                    <small>
                                      {requirementsById.get(x.id)
                                        ?.category.replace(
                                          "field-elective",
                                          "field elective",
                                        )}{" "}
                                      · {x.credits} {x.synthetic ? "demo credits" : "credits"}
                                    </small>
                                  )}
                                </span>
                              </label>
                              );
                            })}
                          </div>
                          <button
                            type="button"
                            className="button button-secondary"
                            onClick={() => {
                              if (picker.current) {
                                picker.current.open = false;
                                picker.current
                                  .querySelector("summary")
                                  ?.focus();
                              }
                            }}
                          >
                            Done
                          </button>
                        </div>
                      </details>}
                      <select
                        aria-label="Course year"
                        value={selectedYear}
                        onChange={(e) => setPickerYear(e.target.value)}
                      >
                        {studyYears.map((y) => (
                          <option key={y} value={y}>
                            Year {y}
                          </option>
                        ))}
                      </select>
                      <select
                        aria-label="Course semester"
                        value={pickerSemester}
                        onChange={e => setPickerSemester(e.target.value as "all" | "1" | "2")}
                      >
                        <option value="all">All semesters</option>
                        <option value="1">Semester 1</option>
                        <option value="2">Semester 2</option>
                      </select>
                      </div>
                    )}
                    {gradeValidationAttempted && missingPreviousGradeIdsList.length > 0 && (
                      <div className="coursework-grade-alert" role="alert">
                        <span>
                          Enter final grades (A–F) for {missingPreviousGradeIdsList.length} previous-semester{" "}
                          {missingPreviousGradeIdsList.length === 1 ? "course" : "courses"} before saving:{" "}
                          {missingPreviousGradeIdsList.join(", ")}.
                        </span>
                        {(() => {
                          const missingYears = [...new Set(missingPreviousGradeIdsList.map((id) => yearOf(id)).filter(Boolean))];
                          const otherYears = missingYears.filter((y) => y !== selectedYear);
                          if (!otherYears.length) return null;
                          return (
                            <div className="coursework-grade-alert-actions">
                              {otherYears.map((y) => (
                                <button
                                  key={y}
                                  type="button"
                                  className="button button-quiet prereq-add-btn"
                                  onClick={() => {
                                    setEditingCoursework(true);
                                    setPickerYear(y);
                                    setPickerSemester("all");
                                  }}
                                >
                                  Go to Year {y}
                                </button>
                              ))}
                            </div>
                          );
                        })()}
                      </div>
                    )}
                    <div aria-label="Selected completed courses">
                      {(() => {
                        // Keep ungraded additions visible without adding them to completed courses.
                        const extraCourseIds = [
                          ...new Set([
                              ...[...savedCourseIds].filter(id => !failedCompulsorySet.has(id)),
                            ...recordsDraft
                              .filter((r) => !failedCompulsorySet.has(r.courseId) && (r.result !== "passed" ||
                                !state.academicRecords?.some(saved => saved.courseId === r.courseId && saved.result === "passed")))
                              .map((r) => r.courseId),
                          ]),
                        ].filter((id) => !profile.courses.includes(id));
                        const displayIds = [...new Set([...profile.courses, ...extraCourseIds, ...placementById.keys()])];
                        const year = selectedYear;
                        const byTerm = new Map<string, string[]>();
                        let count = 0;
                        for (const id of displayIds) {
                          if (yearOf(id) !== year) continue;
                          const term = semesterOf(id, year);
                          if (pickerSemester !== "all" && term !== pickerSemester) continue;
                          if (!byTerm.has(term)) byTerm.set(term, []);
                          byTerm.get(term)!.push(id);
                          count++;
                        }
                        if (!displayIds.length) {
                          return (
                            <div className="empty-state compact coursework-empty">
                              <p>
                                Your completed and in-progress courses will appear here grouped by study year.
                              </p>
                              {!editingCoursework && (
                                <button
                                  type="button"
                                  className="button button-secondary"
                                  onClick={() => setEditingCoursework(true)}
                                >
                                  + Add courses
                                </button>
                              )}
                            </div>
                          );
                        }
                        if (!count) {
                          return <div className="empty-state compact coursework-empty"><p>No coursework matches this year and semester filter.</p></div>;
                        }
                        return (
                            <section className="coursework-group" key={year}>
                              <div className="coursework-group-head">
                                <h3>
                                  {year ? `Year ${year}` : "Year unspecified"}
                                </h3>
                                <span>
                                  {count} {count === 1 ? "course" : "courses"}
                                </span>
                              </div>
                              {["1", "2", ""].map(term => {
                                const termIds = byTerm.get(term);
                                if (!termIds) return null;
                                return (
                                <div className="coursework-semester-group" key={term || "unspecified"}>
                                  <h4>{term ? `Semester ${term}` : "Semester unspecified"}</h4>
                                  <div className="coursework-list">
                                {termIds.map((id) => {
                                  const courseObj = item(id);
                                  const record = recordsById.get(id);
                                  const isPlannedOnly = extraCourseIds.includes(id);
                                  const effectiveRecord: AcademicResult | undefined =
                                    record ||
                                    (isPlannedOnly || (!profile.courses.includes(id) && placementById.get(id)?.current)
                                      ? { courseId: id, result: "in-progress", grade: null, semester: null }
                                      : undefined);
                                  const courseCategory = requirementsById.get(id)?.category;
                                  const isFailedCompulsory = failedCompulsorySet.has(id);
                                  const isInProgress = effectiveRecord?.result === "in-progress";
                                  const candidatePrereqs = (courseObj?.prerequisiteCandidates || []).filter(
                                    (c) => !profile.programme || c.programmeId === profile.programme,
                                  );
                                  const allPrereqs = [
                                    ...(courseObj?.prerequisites || []).map((preId) => ({
                                      predecessorId: preId,
                                      gradeAsPrinted: null as string | null,
                                      candidate: false,
                                    })),
                                    ...candidatePrereqs
                                      .filter((c) => !(courseObj?.prerequisites || []).includes(c.predecessorId))
                                      .map((c) => ({
                                        predecessorId: c.predecessorId,
                                        gradeAsPrinted: c.gradeAsPrinted,
                                        candidate: true,
                                      })),
                                  ];
                                  const hasPrereqPassed = (preId: string) => {
                                    const preRec = recordsById.get(preId);
                                    if (preRec) return preRec.result === "passed";
                                    return profile.courses.includes(preId);
                                  };
                                  const missingPrereqs = allPrereqs.filter(
                                    (pr) => !pr.candidate && !hasPrereqPassed(pr.predecessorId),
                                  );
                                  const laterPrereqs = allPrereqs.filter((pr) => {
                                    if (!hasPrereqPassed(pr.predecessorId) || !year) return false;
                                    const preYear = yearOf(pr.predecessorId);
                                    return Boolean(preYear) && Number(preYear) > Number(year);
                                  });
                                  const lowGradePrereqs = allPrereqs.filter((pr) => {
                                    if (!pr.gradeAsPrinted || !hasPrereqPassed(pr.predecessorId)) return false;
                                    const preRec = recordsById.get(pr.predecessorId);
                                    if (!preRec?.grade) return false;
                                    return (
                                      GRADES_DESC.indexOf(preRec.grade as (typeof GRADES_DESC)[number]) >
                                      GRADES_DESC.indexOf(pr.gradeAsPrinted as (typeof GRADES_DESC)[number])
                                    );
                                  });
                                  const isMissingGrade =
                                    gradeValidationAttempted && missingPreviousGradeIds.has(id);
                                  const isFailedGrade =
                                    effectiveRecord?.result === "failed" || effectiveRecord?.grade === "F";
                                  return (
                                    <div className={`coursework-item-wrap${isFailedCompulsory ? " is-failed" : ""}${isMissingGrade ? " is-missing-grade" : ""}`} key={id}>
                                      <div className="coursework-item">
                                        <div className="coursework-item-main">
                                          <span className="code-chip">{id}</span>
                                          <span className="coursework-item-name">
                                            {courseObj?.name || "Course unavailable"}
                                          </span>
                                          {isFailedCompulsory ? (
                                            <RetakeBadge category={courseCategory} />
                                          ) : isFailedGrade ? (
                                            <span className="retake-badge">Retake required</span>
                                          ) : null}
                                          {isMissingGrade && (
                                            <span className="coursework-missing-note">Grade required</span>
                                          )}
                                          {isInProgress && (
                                            <span className="match-tag">In progress</span>
                                          )}
                                        </div>
                                        <div className="coursework-item-actions">
                                          {editingCoursework ? (
                                            <>
                                              <GradeSelect
                                                courseId={id}
                                                record={effectiveRecord}
                                                invalid={isMissingGrade}
                                                onChange={updateCourseRecord}
                                              />
                                              <button
                                                type="button"
                                                className="icon-button"
                                                aria-label={`Remove ${id}`}
                                                disabled={busy}
                                                onClick={() => {
                                                  const inActivities =
                                                    Object.hasOwn(state.activities, id) &&
                                                    state.activities[id] !== "Completed";
                                                  if (profile.courses.includes(id)) {
                                                    setProfile(
                                                      changeCourses(
                                                        profile.courses.filter((x) => x !== id),
                                                      ),
                                                    );
                                                  }
                                                  setRecordsDraft((prev) =>
                                                    prev.filter((r) => r.courseId !== id),
                                                  );
                                                  if (inActivities) {
                                                    void action("/api/activities", "PUT", {
                                                      ids: Object.keys(state.activities).filter(
                                                        (x) => x !== id,
                                                      ),
                                                    });
                                                  }
                                                }}
                                              >
                                                <Icon name="close" />
                                              </button>
                                            </>
                                          ) : (
                                            <div className="coursework-readonly-meta">
                                              <span
                                                className={`coursework-pill${
                                                  isMissingGrade
                                                    ? " is-invalid"
                                                    : effectiveRecord?.result === "passed"
                                                      ? " is-passed"
                                                      : effectiveRecord?.result === "failed"
                                                        ? " is-failed"
                                                        : effectiveRecord?.result === "in-progress"
                                                          ? " is-progress"
                                                          : effectiveRecord?.grade
                                                            ? " is-grade"
                                                            : ""
                                                }`}
                                              >
                                                {effectiveRecord?.result === "passed"
                                                  ? effectiveRecord.grade || "Passed"
                                                  : effectiveRecord?.result === "failed"
                                                    ? effectiveRecord.grade || "F"
                                                    : effectiveRecord?.result === "in-progress"
                                                      ? "In progress"
                                                      : effectiveRecord?.grade
                                                        ? effectiveRecord.grade
                                                        : "Not recorded"}
                                              </span>
                                              {year ? (
                                                <span
                                                  className={`coursework-pill coursework-year-pill${
                                                    !isPlannedOnly && !studyYears.includes(year) ? " is-invalid" : ""
                                                  }`}
                                                >
                                                  {isPlannedOnly || studyYears.includes(year)
                                                    ? `Year ${year}`
                                                    : `Year ${year} (not reached)`}
                                                </span>
                                              ) : !isPlannedOnly ? (
                                                <span className="coursework-pill coursework-year-pill">
                                                  Unspecified
                                                </span>
                                              ) : null}
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                      {missingPrereqs.length > 0 && (
                                        <div className="prereq-alert" role="status">
                                          <span>
                                            {"Prerequisite not listed: "}
                                            {missingPrereqs
                                              .map((pr) =>
                                                pr.gradeAsPrinted
                                                  ? `${pr.predecessorId} (min ${pr.gradeAsPrinted})`
                                                  : pr.predecessorId,
                                              )
                                              .join(", ")}
                                          </span>
                                          {editingCoursework && missingPrereqs.filter(pr =>
                                            !recordsById.has(pr.predecessorId) &&
                                            !placementById.has(pr.predecessorId)
                                          ).map((pr) => (
                                            <button
                                              key={pr.predecessorId}
                                              type="button"
                                              className="button button-quiet prereq-add-btn"
                                              onClick={() => updateCourseRecord(pr.predecessorId, { result: "unknown" })}
                                            >
                                              + Add {pr.predecessorId}
                                            </button>
                                          ))}
                                        </div>
                                      )}
                                      {laterPrereqs.length > 0 && (
                                        <div className="prereq-alert" role="status">
                                          <span>
                                            Prerequisite{" "}
                                            {laterPrereqs.map((pr) => pr.predecessorId).join(", ")} is tagged in a later year than {id}.
                                          </span>
                                        </div>
                                      )}
                                      {lowGradePrereqs.length > 0 && (
                                        <div className="prereq-alert" role="status">
                                          <span>
                                            {lowGradePrereqs
                                              .map((pr) => {
                                                const g = recordsById.get(pr.predecessorId)?.grade;
                                                return `${pr.predecessorId} requires min grade ${pr.gradeAsPrinted} for ${id} (recorded: ${g})`;
                                              })
                                              .join("; ")}.
                                          </span>
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                                  </div>
                                </div>
                                );
                              })}
                            </section>
                          );
                      })()}
                    </div>
                    {(() => {
                      const failedCompulsoryIds = [...failedCompulsorySet].filter(id => !profile.courses.includes(id));
                      if (!failedCompulsoryIds.length) return null;
                      return (
                        <section className="coursework-group coursework-group-failed" aria-label="Failed compulsory courses requiring retake">
                          <div className="coursework-group-head">
                            <h3>Failed compulsory courses — Retake required</h3>
                            <span>
                              {failedCompulsoryIds.length}{" "}
                              {failedCompulsoryIds.length === 1 ? "course" : "courses"}
                            </span>
                          </div>
                          <div className="coursework-list">
                            {failedCompulsoryIds.map((id) => {
                              const record = recordsById.get(id);
                              const cat = requirementsById.get(id)?.category;
                              return (
                                <div className="coursework-item-wrap is-failed" key={id}>
                                  <div className="coursework-item">
                                    <div className="coursework-item-main">
                                      <span className="code-chip">{id}</span>
                                      <span className="coursework-item-name">
                                        {item(id)?.name || id}
                                      </span>
                                      <RetakeBadge category={cat} />
                                    </div>
                                    <div className="coursework-item-actions">
                                      {editingCoursework ? (
                                        <>
                                          <GradeSelect
                                            courseId={id}
                                            record={record}
                                            invalid
                                            onChange={updateCourseRecord}
                                          />
                                          <button
                                            type="button"
                                            className="icon-button"
                                            aria-label={`Remove ${id}`}
                                            disabled={busy}
                                            onClick={() =>
                                              setRecordsDraft((prev) =>
                                                prev.filter((r) => r.courseId !== id),
                                              )
                                            }
                                          >
                                            <Icon name="close" />
                                          </button>
                                        </>
                                      ) : (
                                        <span className="coursework-pill is-failed">
                                          {record?.grade || "F"}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </section>
                      );
                    })()}
                  </section>
                </div>
              </form>
              {renderTimetableSection()}
              </>
            )}
            {tab === tabs[2] && (() => {
              const profileLabel =
                role?.name ||
                (state.retrievedCareer
                  ? `${state.retrievedCareer.canonicalTitle} (source profile)`
                  : "Not selected");
              const comparisons = [...(state.nlpMappings?.comparisons?.[reviewCourse?.id || ""] || [])].sort((left, right) => {
                if (left.matched !== right.matched) return left.matched ? -1 : 1;
                const leftScore = left.semanticSimilarity ?? -1;
                const rightScore = right.semanticSimilarity ?? -1;
                if (leftScore !== rightScore) return rightScore - leftScore;
                if (left.phraseCoverage !== right.phraseCoverage) return right.phraseCoverage - left.phraseCoverage;
                return left.name.localeCompare(right.name);
              });
              const activeComparison =
                comparisons.find((c) => c.name === selectedComparisonName) ||
                comparisons[0] ||
                null;
              const matchedComparisonCount = comparisons.filter((c) => c.matched).length;
              const comparisonLabel = (c: (typeof comparisons)[number]) =>
                c.matched
                  ? c.method === "phrase"
                    ? "Phrase match"
                    : "Semantic match"
                  : c.semanticSimilarity === null
                    ? "Not assessed"
                    : "Below threshold";
              const courseEvidencePanel = (
                <section className="panel analysis-matching-card sketch-host">
                  <BackgroundSketch
                    variant="books"
                    placement="bottom-right"
                    className="bg-sketch--soft"
                  />
                  <details className="analysis-matching-disclosure">
                    <summary className="analysis-matching-summary">
                      <div className="analysis-matching-summary-copy">
                        <h2>Course evidence</h2>
                        <span className="muted">Learning outcomes and skill matching for each course</span>
                      </div>
                      <span className="badge">
                        {reviewCourses.length}{" "}
                        {reviewCourses.length === 1 ? "course" : "courses"}
                      </span>
                    </summary>
                    <div className="analysis-matching-body">
                      {reviewCourse ? (
                        <>
                          <label className="analysis-matching-picker">
                            Course to review
                            <select
                              value={reviewCourse.id}
                              onChange={(event) => {
                                setReviewCourseId(event.target.value);
                                setSelectedComparisonName("");
                              }}
                            >
                              {reviewCourses.map((course) => (
                                <option key={course.id} value={course.id}>
                                  {reviewCourseLabel(course)}
                                </option>
                              ))}
                            </select>
                          </label>
                          <div className="underline-tabs" role="tablist" aria-label="Course evidence view">
                            <button
                              type="button"
                              role="tab"
                              aria-selected={evidenceView === "outcomes"}
                              className={evidenceView === "outcomes" ? "underline-tab active" : "underline-tab"}
                              onClick={() => setEvidenceView("outcomes")}
                            >
                              Learning outcomes{" "}
                              <span className="underline-tab-count">{reviewCourse.outcomes?.length || 0}</span>
                            </button>
                            <button
                              type="button"
                              role="tab"
                              aria-selected={evidenceView === "matching"}
                              className={evidenceView === "matching" ? "underline-tab active" : "underline-tab"}
                              onClick={() => setEvidenceView("matching")}
                            >
                              Skill matching{" "}
                              {comparisons.length > 0 && (
                                <span className="underline-tab-count">
                                  {matchedComparisonCount} of {comparisons.length}
                                </span>
                              )}
                            </button>
                          </div>
                          {evidenceView === "outcomes" ? (
                            <div
                              className="outcome-content"
                              key={reviewCourse.id}
                              tabIndex={0}
                              role="region"
                              aria-label={`Course outcomes for ${reviewCourse.id}`}
                            >
                              <div className="outcome-head">
                                <div className="outcome-title-row">
                                  <span className="code-chip">{reviewCourse.id}</span>
                                  <h3>{reviewCourse.name}</h3>
                                  {ongoingCourseIds.has(reviewCourse.id) && (
                                    <span className="badge">In progress</span>
                                  )}
                                </div>
                                <p className="source">Source: {reviewCourse.source}</p>
                              </div>
                              <div className="outcome-grid">
                                <div className="outcome-col">
                                  <h4>Learning outcomes</h4>
                                  {reviewCourse.outcomes?.length ? (
                                    <ol className="outcome-list">
                                      {reviewCourse.outcomes.map((outcome, index) => (
                                        <li key={index}>
                                          <span className="outcome-clo-tag" aria-hidden="true">CLO {index + 1}</span>
                                          <span>{outcome}</span>
                                        </li>
                                      ))}
                                    </ol>
                                  ) : (
                                    <p className="muted">
                                      No learning outcomes have been recorded for this course.
                                    </p>
                                  )}
                                </div>
                                <div className="outcome-col outcome-col--meta">
                                  <h4>Course description</h4>
                                  <p className="outcome-description">
                                    {reviewCourse.description || "No course description recorded."}
                                  </p>
                                  <dl className="metadata outcome-meta-cards">
                                    <div>
                                      <dt>Matched career skills (automatic)</dt>
                                      <dd>
                                        {!planMatches ? (
                                          "Run Analysis to see matches"
                                        ) : planMatches[reviewCourse.id]?.length ? (
                                          <div className="skill-tags">
                                            {planMatches[reviewCourse.id].map((match) => (
                                              <span key={match.skillId}>{skill(match.skillId)}</span>
                                            ))}
                                          </div>
                                        ) : (
                                          "No career skills matched"
                                        )}
                                      </dd>
                                    </div>
                                    {reviewCourse.prerequisiteStatus !== "Not transcribed" && (
                                      <div>
                                        <dt>Prerequisites</dt>
                                        <dd>
                                          {reviewCourse.prerequisites
                                            .map((id) => item(id)?.name || id)
                                            .join(", ") || "None listed"}
                                        </dd>
                                      </div>
                                    )}
                                  </dl>
                                </div>
                              </div>
                            </div>
                          ) : comparisons.length > 0 && activeComparison ? (
                            <div className="matching-master-detail" role="region" aria-label="Skill comparisons" tabIndex={0}>
                              <div className="matching-skill-list" role="listbox" aria-label="Compared skills">
                                {comparisons.map((comparison) => {
                                  const isSelected = comparison.name === activeComparison.name;
                                  return (
                                    <button
                                      key={comparison.name}
                                      type="button"
                                      role="option"
                                      aria-selected={isSelected}
                                      className={`matching-skill-btn${isSelected ? " is-active" : ""}${comparison.matched ? " is-matched" : ""}`}
                                      onClick={() => setSelectedComparisonName(comparison.name)}
                                    >
                                      <span className="matching-skill-name">{comparison.name}</span>
                                      <span className="badge">{comparisonLabel(comparison)}</span>
                                    </button>
                                  );
                                })}
                              </div>
                              <div className="matching-detail-pane">
                                <div className="matching-detail-head">
                                  <h3>{activeComparison.name}</h3>
                                  <span className="badge">{comparisonLabel(activeComparison)}</span>
                                </div>
                                <dl className="matching-metric-tiles">
                                  <div>
                                    <dt>Phrase coverage</dt>
                                    <dd>{activeComparison.phraseCoverage}%</dd>
                                    <span className="muted">
                                      {activeComparison.phraseCloCount} of {activeComparison.cloCount} CLOs
                                    </span>
                                  </div>
                                  <div>
                                    <dt>Semantic similarity</dt>
                                    <dd>
                                      {activeComparison.semanticSimilarity === null
                                        ? "Unavailable"
                                        : `${(activeComparison.semanticSimilarity * 100).toFixed(1)}%`}
                                    </dd>
                                    <span className="muted">
                                      {activeComparison.semanticSimilarity === null
                                        ? "Not assessed semantically"
                                        : (activeComparison.method === "phrase"
                                            ? activeComparison.semanticSimilarity >= activeComparison.threshold
                                            : activeComparison.matched)
                                          ? "Meets threshold"
                                          : "Below threshold"}
                                    </span>
                                  </div>
                                  <div>
                                    <dt>Minimum threshold</dt>
                                    <dd>{(activeComparison.threshold * 100).toFixed(1)}%</dd>
                                    <span className="muted">Required for semantic match</span>
                                  </div>
                                </dl>
                                {activeComparison.closestEvidence && (
                                  <div className="matching-detail-quote">
                                    <span className="matching-detail-quote-label">Closest CLO sentence</span>
                                    <p>{activeComparison.closestEvidence}</p>
                                  </div>
                                )}
                                <p className="panel-note matching-detail-note">
                                  {activeComparison.matched
                                    ? "This match contributes to skill coverage for this course."
                                    : "This comparison contributes no skill coverage."}
                                </p>
                              </div>
                            </div>
                          ) : (
                            <p className="muted">Run Analysis to load the matching breakdown.</p>
                          )}
                        </>
                      ) : (
                        <p>Save completed or in-progress courses on Academic Profile to see their evidence.</p>
                      )}
                    </div>
                  </details>
                </section>
              );
              return (
              <>
                {!a ? (
                  <>
                    <section className="panel empty-state state-card state-card--empty sketch-host">
                      <BackgroundSketch variant="books" placement="bottom-left" />
                      <BackgroundSketch
                        variant="magnifying"
                        placement="bottom-right"
                      />
                      <span className="state-icon-badge" aria-hidden="true">
                        <Icon name="analysis" />
                      </span>
                      <h2>{analysisFeedback.title}</h2>
                      <p>{analysisFeedback.message}</p>
                      <button
                        className="button button-secondary"
                        disabled={busy}
                        onClick={() => analysisFeedback.run ? void action("/api/analyze", "POST") : setTab(tabs[1])}
                      >
                        {analysisFeedback.label} <Icon name="arrow" />
                      </button>
                    </section>
                    {courseEvidencePanel}
                  </>
                ) : (
                    <div className="analysis-layout">
                      <div>
                        <div className="underline-tabs" role="tablist" aria-label="Filter career skills">
                          <button
                            type="button"
                            role="tab"
                            aria-selected={skillFilter === "all"}
                            className={skillFilter === "all" ? "underline-tab active" : "underline-tab"}
                            onClick={() => setSkillFilter("all")}
                          >
                            All <span className="underline-tab-count">{a.required}</span>
                          </button>
                          <button
                            type="button"
                            role="tab"
                            aria-selected={skillFilter === "missing"}
                            className={skillFilter === "missing" ? "underline-tab active" : "underline-tab"}
                            onClick={() => setSkillFilter("missing")}
                          >
                            Missing <span className="underline-tab-count">{a.missing.length}</span>
                          </button>
                          <button
                            type="button"
                            role="tab"
                            aria-selected={skillFilter === "covered"}
                            className={skillFilter === "covered" ? "underline-tab active" : "underline-tab"}
                            onClick={() => setSkillFilter("covered")}
                          >
                            Covered <span className="underline-tab-count">{a.covered.length}</span>
                          </button>
                        </div>
                        <section className="panel skill-list-panel skill-board-panel sketch-host">
                          <BackgroundSketch
                            variant="magnifying"
                            placement="bottom-right"
                            className="bg-sketch--soft"
                          />
                          <div className={`skill-board${skillFilter !== "all" ? " skill-board--single" : ""}`}>
                            {skillFilter !== "missing" && (
                              <div className="skill-board-col">
                                <div className="skill-board-col-head">
                                  <h3>Covered</h3>
                                  <span className="badge">
                                    {a.covered.length} {a.covered.length === 1 ? "skill" : "skills"}
                                  </span>
                                </div>
                                {a.covered.length ? (
                                  <div className="skill-board-list">
                                    {a.covered.map((id) => {
                                      const firstSource = a.sources[id]?.[0];
                                      const firstMatch = firstSource?.matches?.[0];
                                      const firstExcerpt = firstSource?.evidence?.[0];
                                      return (
                                        <div className="skill-board-card skill-board-card--covered" key={id}>
                                          <div className="skill-board-card-top">
                                            <div className="skill-board-card-head">
                                              <span className="skill-status-icon covered" aria-hidden="true">
                                                <Icon name="check" />
                                              </span>
                                              <strong>{skill(id)}</strong>
                                            </div>
                                            {(firstSource || firstMatch) && (
                                              <div className="skill-board-tags">
                                                {firstSource && (
                                                  <span className="code-chip">
                                                    {firstSource.id || firstSource.name}
                                                    {firstSource.completionYear &&
                                                      ` · Year ${firstSource.completionYear}`}
                                                  </span>
                                                )}
                                                {firstMatch && (
                                                  <span className="match-tag">
                                                    {firstMatch.method === "phrase"
                                                      ? "Phrase match"
                                                      : `Semantic · ${firstMatch.score.toFixed(2)}`}
                                                  </span>
                                                )}
                                              </div>
                                            )}
                                          </div>
                                          {firstExcerpt && (
                                            <p className="unified-skill-excerpt">
                                              “{firstExcerpt}”
                                            </p>
                                          )}
                                          <details className="unified-skill-details skill-evidence-details">
                                            <summary>
                                              View evidence ({a.sources[id].length}{" "}
                                              {a.sources[id].length === 1
                                                ? "source"
                                                : "sources"})
                                            </summary>
                                            <div className="skill-evidence-list">
                                              {a.sources[id].map((source, i) => (
                                                <div className="skill-evidence-item" key={i}>
                                                  <div className="skill-evidence-head">
                                                    <div className="skill-evidence-title">
                                                      {source.kind === "course" && source.id && (
                                                        <span className="code-chip">{source.id}</span>
                                                      )}
                                                      <h4>
                                                        {source.name}
                                                        {source.completionYear && ` · Year ${source.completionYear}`}
                                                      </h4>
                                                    </div>
                                                    {source.matches?.length ? (
                                                      <span className="match-tag">
                                                        {source.matches
                                                          .map((match) =>
                                                            match.method === "phrase"
                                                              ? "Phrase match"
                                                              : `Semantic · ${match.score.toFixed(2)}`,
                                                          )
                                                          .join(" · ")}
                                                      </span>
                                                    ) : null}
                                                  </div>
                                                  <div className="skill-evidence-quotes">
                                                    {source.evidence.map((text, j) => (
                                                      <blockquote key={j}>{text}</blockquote>
                                                    ))}
                                                  </div>
                                                  <p className="source">Source: {source.source}</p>
                                                </div>
                                              ))}
                                            </div>
                                          </details>
                                        </div>
                                      );
                                    })}
                                  </div>
                                ) : (
                                  <div className="empty-state compact">
                                    <p>
                                      No covered skills yet. Accepted matches will appear here with their supporting evidence.
                                    </p>
                                  </div>
                                )}
                              </div>
                            )}
                            {skillFilter !== "covered" && (
                              <div className="skill-board-col">
                                <div className="skill-board-col-head">
                                  <h3>Missing</h3>
                                  <span className="badge">
                                    {a.missing.length} {a.missing.length === 1 ? "skill" : "skills"}
                                  </span>
                                </div>
                                {a.missing.length ? (
                                  <div className="skill-board-list">
                                    {a.missing.map((id) => (
                                      <div className="skill-board-card skill-board-card--missing" key={id}>
                                        <div className="skill-board-missing-row">
                                          <div className="skill-board-missing-copy">
                                            <strong>{skill(id)}</strong>
                                            <span className="muted">Not yet covered</span>
                                          </div>
                                          <button
                                            type="button"
                                            className="button button-secondary skill-board-action"
                                            onClick={() => {
                                              setResourceSkill(id);
                                              setTab(tabs[3]);
                                            }}
                                          >
                                            Find courses <Icon name="arrow" />
                                          </button>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  <div className="empty-state compact">
                                    <p>
                                      All listed career skills are covered by your recorded learning.
                                    </p>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </section>
                      </div>
                      <aside className="analysis-rail">
                        <section className="panel sketch-host">
                          <BackgroundSketch
                            variant="graduation"
                            placement="bottom-right"
                            className="bg-sketch--soft"
                          />
                          <div className="rail-card-head">
                            <h2>Coverage summary</h2>
                          </div>
                          <div className="rail-card-head">
                            <span className="score-label">Career Readiness Score</span>
                            <strong className="rail-percent">{a.score}%</strong>
                          </div>
                          <p className="rail-subtitle">
                            <strong>
                              {a.covered.length} of {a.required}
                            </strong>{" "}
                            career skills covered for <strong>{target}</strong>
                          </p>
                          <div className="coverage-bar" aria-hidden="true">
                            <div
                              className="coverage-bar-fill"
                              style={{
                                width: `${Math.min(100, Math.max(0, a.score))}%`,
                              }}
                            />
                          </div>
                          <div className="analysis-rail-metrics">
                            <div className="analysis-rail-metric">
                              <span>Covered</span>
                              <strong>{a.covered.length}</strong>
                            </div>
                            <div className="analysis-rail-metric">
                              <span>Missing</span>
                              <strong>{a.missing.length}</strong>
                            </div>
                          </div>
                          <div className="analysis-rail-basis">
                            <p>
                              {profileLabel !== target && (
                                <span>
                                  {state.profile.comparisonCareerId ? "Comparing with" : "Profile"}: {profileLabel}
                                </span>
                              )}
                              <span>
                                {completedCount}{" "}
                                {completedCount === 1 ? "completed course" : "completed courses"}
                              </span>
                              <span>Updated {dateLabel(a.date, true)}</span>
                            </p>
                            <button
                              type="button"
                              className="button button-quiet"
                              onClick={() => setTab(tabs[1])}
                            >
                              Edit profile <Icon name="arrow" />
                            </button>
                          </div>
                        </section>
                        <section className="panel analysis-next-steps sketch-host">
                          <BackgroundSketch
                            variant="compass"
                            placement="bottom-right"
                            className="bg-sketch--soft"
                          />
                          <div className="rail-card-head">
                            <h2>Next steps</h2>
                          </div>
                          {a.missing.length ? (
                            <ol className="analysis-steps">
                              <li>
                                <span className="analysis-step-num" aria-hidden="true">1</span>
                                <span>Review your {a.missing.length} missing {a.missing.length === 1 ? "skill" : "skills"}.</span>
                              </li>
                              <li>
                                <span className="analysis-step-num" aria-hidden="true">2</span>
                                <span>Select <strong>Find courses</strong> on any skill to filter matching options.</span>
                              </li>
                              <li>
                                <span className="analysis-step-num" aria-hidden="true">3</span>
                                <span>Save chosen activities in Recommendations to update your plan.</span>
                              </li>
                            </ol>
                          ) : (
                            <p className="rail-subtitle">
                              All listed career skills are covered. To keep going, choose another target career.
                            </p>
                          )}
                          <button
                            type="button"
                            className="button button-primary analysis-rail-cta"
                            onClick={() => {
                              setResourceSkill("");
                              setTab(a.missing.length ? tabs[3] : tabs[1]);
                            }}
                          >
                            {a.missing.length ? "Explore Recommendations" : "Open Academic Profile"} <Icon name="arrow" />
                          </button>
                        </section>
                      </aside>
                      {courseEvidencePanel}
                    </div>
                )}
              </>
              );
            })()}
            {tab === tabs[3] && (
              <>
                {!a && (
                  <section className="panel empty-state state-card state-card--empty sketch-host">
                    <BackgroundSketch
                      variant="compass"
                      placement="bottom-right"
                    />
                    <span className="state-icon-badge" aria-hidden="true">
                      <Icon name="analysis" />
                    </span>
                    <h2>Run skill-gap analysis first</h2>
                    <p>
                      {state.analysisStatus === "Not run"
                        ? "Recommendations will use the missing skills in your selected career profile."
                        : state.analysisStatus}
                    </p>
                    <button
                      className="button button-secondary"
                      onClick={() => setTab(tabs[2])}
                    >
                      View analysis <Icon name="arrow" />
                    </button>
                  </section>
                )}
                {a && !recommendations.length && (
                  <section className="panel empty-state state-card state-card--empty sketch-host">
                    <BackgroundSketch
                      variant="magnifying"
                      placement="bottom-right"
                    />
                    <span className="state-icon-badge" aria-hidden="true">
                      <Icon name="recommendations" />
                    </span>
                    <h2>No matching learning found</h2>
                    <p>
                      {resourceSkill
                        ? "Show all skills to see every eligible recommendation."
                        : !a.missing.length
                          ? "Your recorded learning covers every skill for this career, so there is nothing left to recommend."
                          : "There are no additional eligible recommendations for your current skill gaps."}
                    </p>
                    {resourceSkill && (
                      <button
                        className="button button-secondary"
                        onClick={() => {
                          setResourceSkill("");
                          setRecTab("all");
                        }}
                      >
                        Show all skills
                      </button>
                    )}
                  </section>
                )}
                {(recommendations.length > 0 || (preview?.activityCount ?? 0) > 0) && (() => {
                  const visibleRecs = recommendations.filter((x) => {
                    if (recTab === "courses") return x.kind === "course";
                    if (recTab === "external") return x.kind === "external";
                    if (recTab === "selected") return selected.includes(x.id);
                    return true;
                  });
                  const activeRec = visibleRecs.find((x) => x.id === activeRecId) || visibleRecs[0] || null;
                  const activeRecChecked = activeRec ? selected.includes(activeRec.id) : false;
                  const activeRecDisabled = activeRec ? activeRec.eligibility?.status === "ineligible" && !activeRecChecked : true;
                  return (
                    <>
                      <div className="underline-tabs" role="tablist" aria-label="Recommendation categories">
                        <button
                          type="button"
                          role="tab"
                          aria-selected={recTab === "all"}
                          className={recTab === "all" ? "underline-tab active" : "underline-tab"}
                          onClick={() => setRecTab("all")}
                        >
                          All eligible{" "}
                          <span className="underline-tab-count">
                            {recommendations.length}
                          </span>
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={recTab === "courses"}
                          className={recTab === "courses" ? "underline-tab active" : "underline-tab"}
                          onClick={() => setRecTab("courses")}
                        >
                          USM courses{" "}
                          <span className="underline-tab-count">
                            {recommendations.filter((x) => x.kind === "course").length}
                          </span>
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={recTab === "external"}
                          className={recTab === "external" ? "underline-tab active" : "underline-tab"}
                          onClick={() => setRecTab("external")}
                        >
                          External courses{" "}
                          <span className="underline-tab-count">
                            {recommendations.filter((x) => x.kind === "external").length}
                          </span>
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={recTab === "selected"}
                          className={recTab === "selected" ? "underline-tab active" : "underline-tab"}
                          onClick={() => setRecTab("selected")}
                        >
                          Selected{" "}
                          <span className="underline-tab-count">
                            {selectedRecommendationCount}
                          </span>
                        </button>
                        <div className="actions rec-selection-actions">
                          <button
                            type="button"
                            className="button button-quiet"
                            disabled={busy || !recommendations.some(x => x.eligibility?.status !== "ineligible" && !selected.includes(x.id))}
                            onClick={() => setSelected(current => [...new Set([
                              ...current,
                              ...recommendations.filter(x => x.eligibility?.status !== "ineligible").map(x => x.id),
                            ])])}
                          >
                            Select all available
                          </button>
                          <button
                            type="button"
                            className="button button-quiet"
                            disabled={busy || !clearableSelection.length}
                            onClick={clearSelection}
                          >
                            Reset selection
                          </button>
                        </div>
                      </div>
                      {preview && preview.totalGaps > 0 && (
                        <section className="panel rec-coverage sketch-host" aria-label="Selection coverage preview" aria-live="polite">
                          <BackgroundSketch
                            variant="skilltree"
                            placement="bottom-right"
                            className="bg-sketch--soft"
                          />
                          <div className="rec-coverage-head">
                            <div>
                              <p className="panel-note rec-coverage-title">
                                Coverage preview · {preview.addressed.length} of {preview.totalGaps} skill gaps your selection could address
                              </p>
                              <p className="muted rec-coverage-hint">
                                Tick options below to update coverage, or click a skill pill to filter. Save selected activities to add them to your Learning Plan.
                              </p>
                            </div>
                            <span className="badge">
                              {preview.addressed.length} / {preview.totalGaps} covered
                            </span>
                          </div>
                          <ul className="rec-coverage-pills">
                            {a?.missing.filter((id, index, gaps) => gaps.indexOf(id) === index).map(id => {
                              const addressed = preview.addressed.includes(id);
                              const filtering = resourceSkill === id;
                              return (
                                <li key={id} className={`rec-coverage-pill ${addressed ? "is-addressed" : "is-unaddressed"}${filtering ? " is-filtering" : ""}`}>
                                  <button
                                    type="button"
                                    className="rec-coverage-pill-btn"
                                    aria-pressed={filtering}
                                    onClick={() => setResourceSkill((current) => (current === id ? "" : id))}
                                  >
                                    <span role="img" aria-label={addressed ? "Addressed" : "Unaddressed"}>{addressed ? "✓" : "−"}</span>
                                    {skill(id)}
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        </section>
                      )}
                      <section className="panel rec-list-panel rec-master-detail-panel sketch-host">
                        <BackgroundSketch
                          variant="compass"
                          placement="bottom-right"
                          className="bg-sketch--soft"
                        />
                        {!visibleRecs.length ? (
                          <div className="empty-state compact">
                            <p>{recTab === "courses" && !resourceSkill && a?.missing.length
                              ? `No USM electives for Year ${state.profile.year}, Semester ${activePlanningSemester.slice(-1)} match your missing skills. Check External courses for other options.`
                              : "No courses in this view yet."}</p>
                          </div>
                        ) : (
                          <div className="rec-master-detail">
                            <div className="rec-master-list">
                              {visibleRecs.map((x) => {
                                const isChecked = selected.includes(x.id);
                                const isActive = activeRec?.id === x.id;
                                return (
                                  <article
                                    className={`rec-master-card${isActive ? " is-active" : ""}${isChecked ? " is-selected" : ""}`}
                                    key={x.id}
                                    onClick={() => setActiveRecId(x.id)}
                                  >
                                    <div className="rec-master-card-top">
                                      <label className="check-row" onClick={(e) => e.stopPropagation()}>
                                        <input
                                          type="checkbox"
                                          disabled={x.eligibility?.status === "ineligible" && !isChecked}
                                          checked={isChecked}
                                          onChange={(e) => {
                                            setActiveRecId(x.id);
                                            setSelected(
                                              e.target.checked
                                                ? [...selected, x.id]
                                                : selected.filter((id) => id !== x.id),
                                            );
                                          }}
                                        />
                                        {x.kind === "course" && (
                                          <span className="code-chip">{x.id}</span>
                                        )}
                                        <strong>{x.name}</strong>
                                      </label>
                                      <span className="badge rec-master-kind">
                                        {x.kind === "course"
                                          ? courseKind(x.id)
                                          : x.provider || "External"}
                                      </span>
                                    </div>
                                    <div className="rec-master-card-meta">
                                      {state.academicRecords?.some((r) => r.courseId === x.id && r.result === 'failed') && (
                                        <RetakeBadge category={x.category} />
                                      )}
                                      {(isChecked || Object.hasOwn(state.activities, x.id)) && (
                                        <span className="added-badge">
                                          {!isChecked ? "Removed when you save"
                                            : Object.hasOwn(state.activities, x.id) ? "Added to plan" : "Selected · not saved yet"}
                                        </span>
                                      )}
                                      {!!x.supports?.length && (
                                        <span className="muted">Preparation for {x.supports.join(", ")}</span>
                                      )}
                                    </div>
                                    {!!x.addressed?.length && (
                                      <div className="rec-master-card-skills">
                                        <div className="skill-tags">
                                          {x.addressed.map((id) => (
                                            <span key={id}>{skill(id)}</span>
                                          ))}
                                        </div>
                                      </div>
                                    )}
                                    {!!x.preparation?.length && (
                                      <div className="inline-warning rec-master-warning" role="status" onClick={(e) => e.stopPropagation()}>
                                        <strong>Complete first</strong>
                                        <ul>
                                          {x.preparation.map(step => {
                                            const option = state.recommendations.find(r => r.id === step.id && r.eligibility?.status !== "ineligible");
                                            return (
                                              <li key={step.id}>
                                                {step.id} · {step.name} · {step.status}
                                                {step.minimumGrade && ` · minimum ${step.minimumGrade}`}
                                                {step.basis === "planning assumption" && " · suggested preparation"}
                                                {" "}
                                                {option ? (
                                                  <button type="button" className="button button-quiet" disabled={selected.includes(step.id)}
                                                    onClick={() => setSelected(ids => ids.includes(step.id) ? ids : [...ids, step.id])}>
                                                    {selected.includes(step.id) ? "Selected" : "Select prerequisite"}
                                                  </button>
                                                ) : (
                                                  <button type="button" className="button button-quiet" onClick={() => setTab(tabs[1])}>
                                                    Open Academic Profile
                                                  </button>
                                                )}
                                              </li>
                                            );
                                          })}
                                        </ul>
                                      </div>
                                    )}
                                    {!!x.unmet?.length && (
                                      <p className="inline-warning rec-master-warning">
                                        Prerequisites still to complete: {x.unmet.join(", ")}
                                      </p>
                                    )}
                                    {x.conflicts?.some(isComparedCheck) && (
                                      <div className="rec-master-schedule">
                                        {warnings(x.conflicts)}
                                      </div>
                                    )}
                                  </article>
                                );
                              })}
                            </div>
                            {activeRec && (
                              <aside className="rec-detail-pane" aria-label={`Details for ${activeRec.name}`}>
                                <div className="rec-detail-head">
                                  <div className="rec-detail-title-group">
                                    <div className="rec-detail-title-row">
                                      {activeRec.kind === "course" && (
                                        <span className="code-chip">{activeRec.id}</span>
                                      )}
                                      <h3>{activeRec.name}</h3>
                                    </div>
                                    <p className="muted rec-detail-subline">
                                      {activeRec.kind === "course"
                                        ? `${activeRec.category ? activeRec.category.replace("field-elective", "Field elective") : courseKind(activeRec.id)} · ${activeRec.credits || 0} ${activeRec.synthetic ? "demo credits" : "credits"} · ${(activeRec.credits || 0) * 40} h SLT`
                                        : `${activeRec.provider || "External resource"} · ${activeRec.cost === "free" ? "Free learning" : activeRec.cost === "audit" ? "Audit access may be available" : "Check provider pricing"}`}
                                      {" · "}Addresses {activeRec.addressed?.length || 0} of {a?.missing.length || 0} missing {a?.missing.length === 1 ? "skill" : "skills"}
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    className={`button ${activeRecChecked ? "button-secondary" : "button-primary"} rec-detail-select-btn`}
                                    disabled={activeRecDisabled}
                                    onClick={() =>
                                      setSelected(
                                        activeRecChecked
                                          ? selected.filter((id) => id !== activeRec.id)
                                          : [...selected, activeRec.id],
                                      )
                                    }
                                  >
                                    {activeRecChecked ? "Selected" : "Add to plan"}
                                  </button>
                                </div>
                                {activeRec.description && (
                                  <div className="rec-detail-section">
                                    <h4>{activeRec.kind === "course" ? "Course description" : "Resource overview"}</h4>
                                    <p className="rec-detail-desc">{activeRec.description}</p>
                                  </div>
                                )}
                                <dl className="metadata rec-detail-meta-grid">
                                  <div>
                                    <dt>Closes missing skills</dt>
                                    <dd>
                                      {activeRec.addressed?.length ? (
                                        <div className="skill-tags">
                                          {activeRec.addressed.map((id) => (
                                            <span key={id}>{skill(id)}</span>
                                          ))}
                                        </div>
                                      ) : (
                                        activeRec.skills.map(skill).join(", ") || "Awaiting reviewed mappings"
                                      )}
                                    </dd>
                                  </div>
                                  {activeRec.kind !== "external" ? (
                                    <div>
                                      <dt>Prerequisites</dt>
                                      <dd>
                                        {activeRec.prerequisiteStatus === "Not transcribed"
                                          ? "Not verified yet"
                                          : activeRec.prerequisites
                                            .map((id) => item(id)?.name || id)
                                            .join(", ") || "None listed"}
                                      </dd>
                                    </div>
                                  ) : (
                                    <div>
                                      <dt>Provider &amp; access</dt>
                                      <dd>
                                        {activeRec.url ? (
                                          <a
                                            href={activeRec.url}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="rec-detail-ext-link"
                                          >
                                            Open {activeRec.provider || "learning"} resource <Icon name="arrow" />
                                          </a>
                                        ) : (
                                          activeRec.provider || "External resource"
                                        )}
                                      </dd>
                                    </div>
                                  )}
                                </dl>
                                {!!activeRec.matches?.length && (
                                  <div className="rec-detail-section">
                                    <h4>Why this learning matched</h4>
                                    <div className="rec-detail-matches">
                                      {activeRec.matches.map((m, i) => (
                                        <div className="rec-detail-match-item" key={i}>
                                          <div className="rec-detail-match-head">
                                            <strong>{skill(m.skillId)}</strong>
                                            <span className="match-tag">
                                              {m.method === "phrase" ? "Phrase match" : "Semantic match"}
                                            </span>
                                          </div>
                                          <p>{m.evidence}</p>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                                {!!activeRec.outcomes?.length && (
                                  <div className="rec-detail-section">
                                    <h4>Learning outcomes</h4>
                                    <ol className="outcome-list">
                                      {activeRec.outcomes.map((outcome, i) => (
                                        <li key={i}>
                                          <span className="outcome-clo-tag" aria-hidden="true">CLO {i + 1}</span>
                                          <span>{outcome}</span>
                                        </li>
                                      ))}
                                    </ol>
                                  </div>
                                )}
                                <p className="source rec-detail-source">Source: {activeRec.source}</p>
                              </aside>
                            )}
                          </div>
                        )}
                      </section>
                    </>
                  );
                })()}
                {unavailableSelectionCount > 0 && (
                  <p className="inline-warning" role="status">
                    Some saved activities are no longer in the catalogue. Saving your selection will remove them.
                  </p>
                )}
              </>
            )}
            {tab === tabs[4] && (
              <>
                {(planIds.length > 0 || activeAcademicRecordIds.length > 0) && <>
                {renderStudyPlanner()}
                {state.planCareerId &&
                  state.planCareerId !== effectiveCareerId && (
                    <section className="panel context-note">
                      <Icon name="alert" />
                      <p>
                        This retained plan belongs to a previous career
                        profile. Update the plan before using it for your
                        current goal.
                      </p>
                    </section>
                  )}
                {!a && (
                  <section className="panel context-note sketch-host">
                    <BackgroundSketch
                      variant="compass"
                      placement="bottom-right"
                    />
                    <Icon name="analysis" />
                    <div>
                      <p>{analysisFeedback.message}</p>
                      <button type="button" className="button button-quiet" onClick={() => setTab(analysisFeedback.run ? tabs[2] : tabs[1])}>
                        {analysisFeedback.run ? "Open Skill-Gap Analysis" : analysisFeedback.label} <Icon name="arrow" />
                      </button>
                    </div>
                  </section>
                )}
                </>}
                {!planIds.length && !activeAcademicRecordIds.length ? (
                  <section className="panel empty-state state-card state-card--empty sketch-host">
                    <BackgroundSketch
                      variant="notebook"
                      placement="bottom-left"
                    />
                    <BackgroundSketch
                      variant="roadmap"
                      placement="bottom-right"
                    />
                    <span className="state-icon-badge" aria-hidden="true">
                      <Icon name="plan" />
                    </span>
                    <h2>Build your learning plan</h2>
                    <p>
                      {a ? "Tick the activities you want in Recommendations, then select Save selected activities." : analysisFeedback.message}
                    </p>
                    <button
                      className="button button-secondary"
                      onClick={() => setTab(a ? tabs[3] : analysisFeedback.run ? tabs[2] : tabs[1])}
                    >
                      {a ? "Browse recommendations" : analysisFeedback.run ? "Open Skill-Gap Analysis" : analysisFeedback.label}
                      <Icon name="arrow" />
                    </button>
                  </section>
                ) : (
                  <section className="panel sketch-host">
                    <BackgroundSketch variant="roadmap" placement="top-right" />
                    <div className="panel-heading">
                      <h2>Learning activities</h2>
                    </div>
                    {a && !!state.unaddressedPlanSkills?.length && (
                      <div className="plan-skill-coverage" role="region" aria-label="Saved plan skill coverage">
                        <p className="panel-note">Skills not yet addressed by saved activities</p>
                        <ul className="rec-coverage-pills">
                          {state.unaddressedPlanSkills.map(id => (
                            <li key={id} className="rec-coverage-pill is-unaddressed">− {skill(id)}</li>
                          ))}
                        </ul>
                        <button type="button" className="button button-quiet" onClick={() => setTab(tabs[3])}>
                          Browse recommendations <Icon name="arrow" />
                        </button>
                      </div>
                    )}
                    <LearningPlanTracks
                      university={trackItems.filter(x => x.kind === "course").map(x => ({
                        item: x,
                        category: x.synthetic ? "Synthetic demo courses" : courseCategories[savedProgramme?.requirements.find(r => r.courseId === x.id)?.category || ""] || "Other USM courses",
                      }))}
                      external={trackItems.filter(x => x.kind === "external").map(x => ({
                        ...x,
                        completed: state.activities[x.id] === "Completed",
                        skills: role?.source
                          ? [...new Set((planMatches?.[x.id] || []).map(match => match.skillId))]
                          : x.skills,
                      }))}
                      missingSkills={a?.missing || []}
                      analysed={!!a}
                      skillName={skill}
                      completeExternal={id => void action(
                        "/api/activity", "PATCH", { id, status: "Completed" },
                        state.activities[id] ? undefined : id,
                      )}
                      renderActivity={(id) => {
                        const x = trackItems.find(entry => entry.id === id);
                        const p = state.plan.find((entry) => entry.id === id);
                        const status = state.activities[id];
                        if (!x) return null;
                        const isExternal = x.kind === "external";
                        const completed = isExternal ? status === "Completed" : completedPlanCourses.has(id);
                        const academicRecord = !isExternal
                          ? state.academicRecords?.find((r) => r.courseId === id)
                          : undefined;
                        const isInProgressRecord = !isExternal && !completed &&
                          (academicRecord?.result === "in-progress" || (!academicRecord && savedCourseIds.has(id)));
                        const isFailedRetake = !isExternal && !completed && academicRecord?.result === "failed";
                        const markComplete = () => void action(
                          "/api/activity", "PATCH", { id, status: "Completed" },
                          status ? undefined : id,
                        );
                        return (
                          <article
                            className={`learning-row plan-activity plan-activity-card ${completed ? "is-completed" : ""}`}
                            key={id}
                            onDoubleClick={isExternal && !completed && !busy ? event => {
                              if (!(event.target instanceof Element) || event.target.closest("button, a, select, summary, label")) return;
                              markComplete();
                            } : undefined}
                          >
                            <div className="plan-activity-heading plan-activity-header">
                              <div className="plan-activity-title-block">
                                <div className="plan-activity-title-row">
                                  {!isExternal && (
                                    <span className="course-code-pill">{id}</span>
                                  )}
                                  <h3>{x.name}</h3>
                                </div>
                                <div className="plan-activity-meta">
                                  {!isExternal && x.credits != null && (
                                    <span className="badge">
                                      {x.credits} {x.synthetic ? "demo credits" : "credits"} · {x.credits * 40} h SLT
                                    </span>
                                  )}
                                  {isExternal && x.durationHours != null && (
                                    <span className="badge">{x.durationHours.toFixed(2)} h</span>
                                  )}
                                  {isFailedRetake && (
                                    <span className="badge badge-danger">Retake</span>
                                  )}
                                </div>
                              </div>
                              {isExternal && status ? (
                                <label className="inline-label">
                                  Status for {id}
                                  <select
                                    disabled={busy}
                                    value={status}
                                    onChange={(e) =>
                                      void action("/api/activity", "PATCH", {
                                        id,
                                        status: e.target.value,
                                      })
                                    }
                                  >
                                    {[
                                      "Pending",
                                      "In Progress",
                                      "Completed",
                                    ].map((value) => (
                                      <option key={value}>{value}</option>
                                    ))}
                                  </select>
                                </label>
                              ) : null}
                            </div>
                            <div className="plan-activity-body">
                              <p className="plan-activity-summary">
                                {p?.explanation ||
                                  (completed
                                    ? "Recorded learning activity"
                                    : isInProgressRecord
                                      ? "Currently in progress in Academic Profile"
                                      : isFailedRetake
                                        ? "Failed course — retake to complete this requirement"
                                        : "Selected for your learning plan")}
                              </p>
                              {isExternal && x.url && (
                                <a className="button button-primary resource-cta" href={x.url}
                                  target="_blank" rel="noreferrer">
                                  Open {x.provider || "learning"} resource <Icon name="arrow" />
                                </a>
                              )}
                              {!completed && warnings(
                                p?.conflicts || state.activityChecks?.[id],
                              )}
                              {isExternal ? details(x) : (
                                <details className="resource-details course-outcomes">
                                  <summary>Course learning outcomes</summary>
                                  {!x.outcomes?.length && <p className="muted">No published outcomes in the catalogue.</p>}
                                  {!!x.outcomes?.length && (
                                    <ol className="outcome-list">
                                      {x.outcomes.map((outcome, index) => {
                                        const matched = role?.source
                                          ? (planMatches?.[id] || [])
                                            .filter(match => outcome.includes(match.evidence))
                                            .map(match => match.skillId)
                                          : x.skills.filter(skillId => x.skillEvidence?.[skillId]?.outcomeIndices?.includes(index));
                                        return (
                                          <li key={index}>
                                            <span className="outcome-clo-tag" aria-hidden="true">CLO {index + 1}</span>
                                            <div className="outcome-body">
                                              <p>{outcome}</p>
                                              {!!matched.length && <div className="skill-tags">{[...new Set(matched)].map(skillId => <span key={skillId}>{skill(skillId)}</span>)}</div>}
                                            </div>
                                          </li>
                                        );
                                      })}
                                    </ol>
                                  )}
                                  <p className="source">Source: {x.source}</p>
                                </details>
                              )}
                            </div>
                            <div className="activity-actions plan-activity-footer">
                              {!isExternal && !status && !completed && !isInProgressRecord && !isFailedRetake && (
                                <button
                                  type="button"
                                  className="button button-secondary"
                                  disabled={busy}
                                  onClick={() =>
                                    void action("/api/activities", "PUT", {
                                      ids: [
                                        ...Object.keys(state.activities),
                                        id,
                                      ],
                                    })
                                  }
                                >
                                  Track activity <Icon name="plus" />
                                </button>
                              )}
                              {!isExternal && (status || completed || isInProgressRecord || isFailedRetake) && (
                                <button type="button" className="button button-secondary" onClick={() => completed ? setTab(tabs[1]) : openCourseResult(id)}>
                                  {completed ? "Review academic record" : "Record course result"}
                                </button>
                              )}
                              {!isExternal && (
                                <span className="muted">
                                  {completed
                                    ? "Course completed"
                                    : isFailedRetake
                                      ? "Retake required"
                                      : isInProgressRecord
                                        ? "In progress"
                                        : "Course result pending"}
                                </span>
                              )}
                              {isExternal && (
                                <button type="button" className="button button-secondary" disabled={busy}
                                  onClick={completed
                                    ? () => void action("/api/activity", "PATCH", { id, status: "Pending" })
                                    : markComplete}>
                                  {completed ? "Undo completion" : "Mark complete"}
                                </button>
                              )}
                              {!isExternal && x.url && (
                                <a
                                  className="button button-secondary"
                                  href={x.url}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  {status === "Completed"
                                    ? "Review resource"
                                    : "Continue learning"}{" "}
                                  <Icon name="arrow" />
                                </a>
                              )}
                              {state.activityCompletedAt?.[id] && (
                                <span className="muted">
                                  Completed{" "}
                                  {dateLabel(state.activityCompletedAt[id])}
                                </span>
                              )}
                              {status && (
                                <button
                                  type="button"
                                  className="button button-quiet remove-activity"
                                  disabled={busy}
                                  aria-label={`Remove ${id}`}
                                  onClick={() =>
                                    void action("/api/activities", "PUT", {
                                      ids: Object.keys(state.activities).filter(
                                        (x) => x !== id,
                                      ),
                                    })
                                  }
                                >
                                  Remove from plan
                                </button>
                              )}
                            </div>
                          </article>
                        );
                      }}
                      completedColumn={
                        <CompletedActivities
                          rows={completedActivities}
                          total={planItems.length}
                          careerName={role?.name || "your career"}
                          busy={busy}
                          onUndo={id => action("/api/activity", "PATCH", { id, status: "Pending" })}
                          onRemove={row => openConfirmation({
                            title: `Remove ${row.name}?`,
                            message: row.external
                              ? "It leaves your plan and its skills stop counting towards your career. Overview history keeps a record of it."
                              : "It leaves your saved activities. Your course result in Academic Profile stays the same.",
                            confirmLabel: "Remove",
                            run: () => void action("/api/activities", "PUT", {
                              ids: Object.keys(state.activities).filter(id => id !== row.id),
                            }),
                          })}
                          onReviewResult={() => setTab(tabs[1])}
                        />
                      }
                    />
                  </section>
                )}
              </>
            )}
          </div>
        )}
      </main>
      {(message || (busy && state)) && (
        <div
          className={`toast ${failed ? "toast-error" : busy ? "toast-pending" : "toast-success"}`}
          role={failed ? "alert" : "status"}
          aria-live={failed ? "assertive" : "polite"}
          onMouseEnter={() => setToastPaused(true)}
          onMouseLeave={() => setToastPaused(false)}
          onFocus={() => setToastPaused(true)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget))
              setToastPaused(false);
          }}
        >
          <span className="toast-icon">
            <Icon name={failed ? "alert" : busy ? "clock" : "check"} />
          </span>
          <div className="toast-copy">
            <strong>{busy ? pendingLabel : message}</strong>
            {!busy && !failed && toastAction && (
              <button
                type="button"
                className="button button-quiet"
                onClick={toastAction.run}
              >
                {toastAction.label}{!toastAction.undo && <> <Icon name="arrow" /></>}
              </button>
            )}
            {/* Reloading drops unsaved edits, so offer it only when the message asks for it. */}
            {failed && state && /reload/i.test(message) && (
              <button
                className="button button-quiet"
                disabled={busy}
                onClick={() => void load()}
              >
                Reload saved workspace
              </button>
            )}
          </div>
          {!busy && (
            <button
              className="icon-button"
              aria-label="Dismiss notification"
              onClick={() => {
                setMessage("");
                setToastPaused(false);
              }}
            >
              <Icon name="close" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
