import ConfirmDialog from "./ConfirmDialog";
import LearningPlanTracks from "./LearningPlanTracks";
import LearningPlanning, { type PlanningState } from "./LearningPlanning";
import TimetableCourseChecklist from "./TimetableCourseChecklist";
import TimetableGrid from "./TimetableGrid";
import CareerPicker from "./CareerPicker";
import RelatedProfiles, { type RelatedResult } from "./RelatedProfiles";
import { normalizeCareerTitle } from "../../../shared/career-titles.mjs";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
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
type Item = {
  id: string;
  name: string;
  description: string;
  skills: string[];
  prerequisites: string[];
  outcomes?: string[];
  skillEvidence?: Record<string, { outcomeIndices?: number[] }>;
  programmeIds?: string[];
  planningEvidence?: { programmeId: string; suggestedSemesters: { year: number; semester: number; source: string }[] }[];
  source: string;
  provider?: string;
  url?: string;
  matches?: { skillId: string; method: string; evidence: string; score: number }[];
  prerequisiteText?: string;
  cost?: string;
  eligibility?: { status: string; reasons: string[] };
  recommendationReason?: string;
  category?: string;
  prerequisiteStatus?: string;
  durationHours?: number | null;
  credits?: number;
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
  careers: { id: string; name: string; skills: string[]; source?: { framework: string; code?: string } }[];
  courses: Item[];
  resources: Item[];
};
type Profile = {
  programme: string;
  year: string;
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
      matches?: { method: string; score: number }[];
    }[]
  >;
};
type Workspace = PlanningState & {
  completedCourseIds?: string[];
  activitySummary?: { ids: string[]; total: number; completed: number; remaining: number };
  timetableCourses?: Item[];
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
      evidence?: { statementIndex: number; quote: string }[];
    }[];
    matchedSkillIds: string[];
    retrievedAt?: string;
  } | null;
  careerRetrievalStatus?: string;
  careerRetrievalOutcome?: string;
  careerRetrievalQuery?: string;
  careerRetrievalCached?: boolean;
  careerSourceCandidates?: { code: string; title: string; url: string }[];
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
  "compass",
  "roadmap",
];
const tabSubtitles = [
  "Track your career readiness, active learning, and semester checks at a glance.",
  "Manage your USM programme, completed courses, target career, and weekly semester timetable.",
  "Compare your completed USM course outcomes against your target career’s required skills.",
  "Filter USM electives and free external resources ranked by the missing skills they cover.",
  "Set weekly study capacity, follow your roadmap, and track learning progress.",
];
const weekdays = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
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
const courseColorKey = (course: string) =>
  course.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
const blankSession = (): Session => ({
  course: "",
  group: "A",
  day: "Monday",
  start: "09:00",
  end: "10:00",
});
function sessionId() {
  let id = localStorage.getItem("laluan-session");
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem("laluan-session", id);
  }
  return id;
}
function weekStart() {
  const date = new Date();
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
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
    year: p.year,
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
    year: "1",
    careerId: "",
    careerTitle: "",
    courses: [],
  });
  const [tab, setTabState] = useState(tabs[0]);
  const [profileResetVersion, setProfileResetVersion] = useState(0);
  const [learningDirty, setLearningDirty] = useState<Record<string, boolean>>({});
  const reportLearningDirty = useCallback((section: string, changed: boolean) => setLearningDirty(previous => previous[section] === changed ? previous : { ...previous, [section]: changed }), []);
  const [confirmation, setConfirmation] = useState<{ title: string; message: string; confirmLabel: string; run: () => void } | null>(null);
  function setTab(next: string) {
    if (next !== tab && Object.values(learningDirty).some(Boolean)) {
      setConfirmation({ title: 'Discard unsaved changes?', message: 'Your academic-result or study-availability edits have not been saved.', confirmLabel: 'Discard changes', run: () => setTabState(next) }); return;
    }
    setTabState(next);
  }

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
  const [sessionPosition, setSessionPosition] = useState({ left: 300, top: 160 });
  const [timetableView, setTimetableView] = useState<"week" | "list">(() =>
    window.matchMedia("(max-width: 760px)").matches ? "list" : "week",
  );
  const [resourceSearch, setResourceSearch] = useState("");
  const [resourceType, setResourceType] = useState("all");
  const [resourceSkill, setResourceSkill] = useState("");
  const [resourceSchedule, setResourceSchedule] = useState("all");
  const [activityFilter, setActivityFilter] = useState("all");
  const [goalTarget, setGoalTarget] = useState(2);
  const [reviewCourseId, setReviewCourseId] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const picker = useRef<HTMLDetailsElement>(null);
  const sessionCourse = useRef<HTMLInputElement>(null);
  const sessionAdd = useRef<HTMLButtonElement>(null);
  const identityEpoch = useRef(0);
  const loadSequence = useRef(0);
  const thisWeek = weekStart();
  useEffect(() => {
    if (firebaseAuth)
      return onAuthStateChanged(firebaseAuth, (u) => {
        identityEpoch.current++;
        setUser(u);
        setState(null);
        setCatalog(null);
        setBusy(false);
        if (!u) {
          setPassword("");
        }
        setAuthReady(true);
      });
  }, []);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    setSessionError("");
  }, [tab]);
  useEffect(() => {
    if (sessionFormOpen && tab === tabs[1]) sessionCourse.current?.focus({ preventScroll: true });
  }, [sessionFormOpen, tab]);
  function openTimetable() {
    setTab(tabs[1]);
    window.setTimeout(() => {
      document
        .getElementById("semester-timetable")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  }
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
    if (path === "/api/profile/reset") { setSearch(""); setPickerYear("1"); setProfileResetVersion(version => version + 1); }
    if (path === "load" || path === "/api/profile/reset" || path === "/api/academic-records" || path === "/api/profile" || path === "/api/career/comparison" || (path === "/api/career/retrieve" && ["source_checked", "matched_catalogue"].includes(s.careerRetrievalOutcome || "")))
      setProfile(normaliseProfile(s.profile, c));
    if (
      path === "load" ||
      ["/api/activities", "/api/activity", "/api/plan"].includes(path)
    )
      setSelected(Object.keys(s.activities));
    if (path === "load" || path === "/api/timetable") {
      setSessions(s.timetable);
      setSemester(s.semester);
    }
    if (path === "load" || path === "/api/goal")
      setGoalTarget(
        s.weeklyGoal?.weekStart === thisWeek ? s.weeklyGoal.target : 2,
      );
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
  async function action(path: string, method: string, body: object = {}, trackId?: string) {
    if (!state || busy) return;
    const epoch = identityEpoch.current;
    const labels: Record<string, [string, string]> = {
      "/api/profile/reset": ["Resetting academic profile…", "Academic profile reset. Timetable and learning activities retained."],
      "/api/profile": [
        "Saving profile and updating analysis…",
        "Academic profile saved.",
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
        "Saving timetable and checking conflicts…",
        "Timetable saved and checked.",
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
    setPendingLabel(labels[path]?.[0] || "Saving changes…");
    setMessage("");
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
      const next = await request(path, method, {
        ...body,
        revision,
      });
      if (epoch !== identityEpoch.current) return;
      accept(next, catalog, path);
      const planFailed =
        path === "/api/plan" && next.planStatus.startsWith("Awaiting refresh");
      const analysisUnavailable = path === "/api/analyze" && !next.analysis;
      setFailed(planFailed || analysisUnavailable);
      setMessage(
        planFailed
          ? "Your plan could not be updated. The previous plan has been retained. Try again or preview without AI."
          : analysisUnavailable
            ? next.analysisStatus ||
            "Skill coverage is not available for this career yet."
            : labels[path]?.[1] || "Changes saved.",
      );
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
      if (epoch === identityEpoch.current) setBusy(false);
    }
  }
  async function authenticate(event: FormEvent) {
    event.preventDefault();
    if (!firebaseAuth) return;
    setAuthSubmitting(true);
    setFailed(false);
    setMessage("");
    try {
      if (register)
        await createUserWithEmailAndPassword(firebaseAuth, email, password);
      else await signInWithEmailAndPassword(firebaseAuth, email, password);
      setPassword("");
    } catch (error) {
      setFailed(true);
      const code = (error as { code?: string }).code;
      setMessage(
        code === "auth/email-already-in-use"
          ? "This email is already registered. Sign in instead."
          : code === "auth/weak-password"
            ? "Use a password with at least six characters."
            : "Unable to sign in. Check your email and password, then try again.",
      );
    } finally {
      setAuthSubmitting(false);
    }
  }
  const skill = (id: string) =>
    catalog?.skills.find((s) => s.id === id)?.name || id;
  const item = (id: string) =>
    [...(catalog?.courses || []), ...(catalog?.resources || [])].find(
      (x) => x.id === id,
    );
  const effectiveCareerId = state?.profile.careerId || state?.profile.comparisonCareerId;
  const role = catalog?.careers.find((r) => r.id === effectiveCareerId);
  const target =
    (state?.profile.careerTitle || role?.name || "Career goal not set")
      .replace(/^(Software developer|Data analyst) \(sample\)$/, "$1");
  const programme = catalog?.programmes?.find(
    (p) => p.id === profile.programme,
  );
  const savedProgramme = catalog?.programmes?.find(
    (p) => p.id === state?.profile.programme,
  );
  const [pickerYear, setPickerYear] = useState("1");
  const studyYears = ["1", "2", "3", "4"].slice(0, Number(profile.year));
  const selectedYear = studyYears.includes(pickerYear) ? pickerYear : profile.year;
  function changeCourses(courses: string[], years = profile.courseYears || {}) {
    return {
      ...profile,
      courses,
      courseYears: Object.fromEntries(Object.entries(years).filter(([id]) => courses.includes(id))),
    };
  }
  const courseOptions = (catalog?.courses || [])
    .filter(
      (x) =>
        !catalog?.programmes?.length ||
        x.programmeIds?.includes(profile.programme),
    )
    .filter((x) =>
      `${x.id} ${x.name}`.toLowerCase().includes(search.trim().toLowerCase()),
    );
  const a = state?.analysis;
  const analysisFeedback = (() => {
    const profileAction = (title: string, message: string, label = "Review academic profile") => ({ title, message, label, run: false });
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
      return { title: "Ready to run analysis", message: `Your profile is saved. Run analysis using the skills for ${role.name}.`, label: "Run Analysis", run: true };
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
  const reviewCourses = (state?.profile.courses || [])
    .map(item)
    .filter((course): course is Item => !!course);
  const reviewCourse =
    reviewCourses.find((course) => course.id === reviewCourseId) ||
    reviewCourses[0];
  const chartHistory = history.filter(
    (x, i) => !i || x.score !== history[i - 1].score,
  );
  const activeIds = Object.keys(state?.activities || {}).filter(
    (id) => state?.activities[id] !== "Completed",
  );
  const timetableYearCourses = new Set((catalog?.courses || []).filter(course =>
    course.planningEvidence?.some(evidence => evidence.programmeId === state?.profile.programme &&
      evidence.suggestedSemesters.some(entry => String(entry.year) === state?.profile.year))).map(course => course.id));
  const nextId =
    activeIds.find((id) => state?.activities[id] === "In Progress") ||
    activeIds[0];
  const completedActivities = Object.values(state?.activities || {}).filter(
    (s) => s === "Completed",
  ).length;
  const courseChecks = (state?.timetableCourses || state?.recommendations || []).filter(
    (x) => x.kind === "course",
  );
  const conflictingCourses = courseChecks.filter((x) =>
    x.conflicts?.some((c) => c.overlaps.length),
  );
  const uncheckedCourses = courseChecks.filter((x) =>
    x.conflicts?.some((c) => c.status === "Timetable not checked"),
  );
  const profileDirty =
    !!state &&
    JSON.stringify(profileInputs(profile)) !==
    JSON.stringify(profileInputs(normaliseProfile(state.profile, catalog)));
  const detailsFor = (p: Profile) => [p.programme, p.year, p.careerId, p.careerTitle || "", p.comparisonCareerId || ""];
  const profileDetailsDirty = !!state && JSON.stringify(detailsFor(profile)) !== JSON.stringify(detailsFor(normaliseProfile(state.profile, catalog)));
  const timetableDirty =
    !!state &&
    (semester !== state.semester ||
      JSON.stringify(sessions) !== JSON.stringify(state.timetable));
  const selectionsDirty =
    !!state &&
    JSON.stringify([...selected].sort()) !==
    JSON.stringify(Object.keys(state.activities).sort());
  const entryDirty =
    sessionFormOpen &&
    JSON.stringify(entry) !==
    JSON.stringify(
      editingSession === null ? blankSession() : sessions[editingSession],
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
  const weekDate = new Date(thisWeek + "T00:00:00");
  const nextWeek = new Date(weekDate);
  nextWeek.setDate(nextWeek.getDate() + 7);
  const weeklyCompleted = Object.entries(
    state?.activityCompletedAt || {},
  ).filter(
    ([id, date]) =>
      state?.activities[id] === "Completed" &&
      new Date(date) >= weekDate &&
      new Date(date) < nextWeek,
  ).length;
  const goal =
    state?.weeklyGoal?.weekStart === thisWeek ? state.weeklyGoal : null;
  const recommendations = (state?.recommendations || []).filter(
    (x) =>
      `${x.id} ${x.name} ${x.provider || ""}`
        .toLowerCase()
        .includes(resourceSearch.toLowerCase()) &&
      (resourceType === "all" || x.kind === resourceType) &&
      (!resourceSkill || x.addressed?.includes(resourceSkill)) &&
      (resourceSchedule === "all" ||
        (resourceSchedule === "conflict"
          ? x.conflicts?.some((c) => c.overlaps.length)
          : resourceSchedule === "unchecked"
            ? x.kind === "course" &&
            x.conflicts?.some((c) => c.status === "Timetable not checked")
            : x.kind === "course" &&
            x.conflicts?.some((c) => c.status === "No conflict detected"))),
  );
  const planIds = state?.activitySummary?.ids || [...new Set([...(state?.plan || []).map(row => row.id), ...Object.keys(state?.activities || {})])];
  const planCompleted = state?.activitySummary?.completed ?? planIds.filter(id => state?.activities[id] === 'Completed').length;
  const completedPlanCourses = new Set(state?.completedCourseIds || state?.profile.courses || []);
  const trackItems = [...new Set([...planIds, ...(state?.profile.courses || [])])]
    .filter(id => {
      const complete = completedPlanCourses.has(id) || state?.activities[id] === "Completed";
      return activityFilter === "all" || complete === (activityFilter === "completed");
    })
    .flatMap(id => {
      const course = catalog?.courses.find(entry => entry.id === id);
      if (course) return [{ ...course, kind: "course" }];
      const resource = catalog?.resources.find(entry => entry.id === id);
      return resource ? [{ ...resource, kind: "external" }] : [];
    });
  const courseCategories: Record<string, string> = {
    core: "Core courses",
    specialisation: "Specialisation courses",
    "field-elective": "Field electives",
  };
  const planMatches = a?.careerId === role?.id ? state?.nlpMappings?.courses : undefined;
  const selectedRecommendationCount = selected.filter((id) =>
    state?.recommendations.some((x) => x.id === id),
  ).length;
  const planStatus =
    state?.planStatus === "Gemini plan — validated"
      ? "Gemini roadmap"
      : state?.planStatus === "Local preview (not Gemini)"
        ? "Local preview"
        : state?.planStatus.startsWith("Awaiting refresh")
          ? "Plan needs updating"
          : state?.planStatus || "Not generated";
  function warnings(checks: Conflict[] = []) {
    return checks.map((c, i) => (
      <div
        className={`schedule-status ${c.overlaps.length ? "is-conflict" : c.status === "Timetable not checked" ? "is-unknown" : "is-clear"}`}
        key={`${c.group}-${i}`}
      >
        <Icon
          name={
            c.overlaps.length
              ? "alert"
              : c.status === "Timetable not checked"
                ? "clock"
                : "check"
          }
        />
        <div>
          <strong>
            {state?.semester} · Group {c.group}: {c.status}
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
      <details className="resource-details">
        <summary>View details — {x.name}</summary>
        <div className="detail-body">
          <p>{x.description}</p>
          {x.prerequisiteText && <p>Provider preparation: {x.prerequisiteText}</p>}
          {!!x.matches?.length && <details><summary>Why this learning matched</summary>{x.matches.map((m, i) => <div key={i}><strong>{skill(m.skillId)} · {m.method === 'phrase' ? 'Phrase match' : 'Semantic match'}</strong><blockquote>{m.evidence}</blockquote></div>)}</details>}
          <dl className="metadata">
            <div>
              <dt>Skills</dt>
              <dd>
                {x.skills.map(skill).join(", ") || "Awaiting reviewed mappings"}
              </dd>
            </div>
            <div>
              <dt>Prerequisites</dt>
              <dd>
                {x.prerequisiteStatus === "Not transcribed"
                  ? "Not verified yet"
                  : x.prerequisites
                    .map((id) => item(id)?.name || id)
                    .join(", ") || "None listed"}
              </dd>
            </div>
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
          {x.url && (
            <a
              className="resource-link"
              href={x.url}
              target="_blank"
              rel="noreferrer"
            >
              Open {x.provider} resource <Icon name="arrow" />
            </a>
          )}
        </div>
      </details>
    );
  }
  function closeSession() {
    setSessionFormOpen(false);
    setEditingSession(null);
    setSessionError("");
    sessionAdd.current?.focus();
  }
  function openSession(index: number | null = null, anchor?: { x: number; y: number }) {
    const host = document.getElementById("semester-timetable")?.getBoundingClientRect();
    const hostWidth = host?.width || window.innerWidth;
    const rawLeft = anchor && host ? anchor.x - host.left + 10 : Math.max(12, hostWidth - 372);
    const rawTop = anchor && host ? anchor.y - host.top : 140;
    setSessionPosition({
      left: Math.max(12, Math.min(rawLeft, Math.max(12, hostWidth - 372))),
      top: Math.max(12, rawTop),
    });
    setEditingSession(index);
    const nextEntry = index === null ? blankSession() : { ...sessions[index] };
    setEntry(nextEntry);
    setEntryColor(courseColors[courseColorKey(nextEntry.course)] || "purple");
    setSessionError("");
    setSessionFormOpen(true);
  }
  function saveSession(event: FormEvent) {
    event.preventDefault();
    if (entry.end <= entry.start) {
      setSessionError("End time must be later than start time.");
      return;
    }
    const value = { ...entry, course: entry.course.trim(), semester };
    if (!value.course) {
      setSessionError("Enter a course code or name.");
      return;
    }
    if (sessions.some((session, index) =>
      index !== editingSession && session.day === value.day &&
      session.start < value.end && value.start < session.end
    )) {
      setSessionError("This time overlaps an existing session. Choose a free time.");
      return;
    }
    const nextColors = { ...courseColors, [courseColorKey(value.course)]: entryColor };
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
  return (
    <div className={`app-shell${!state ? " login-screen" : ""}`}>
      {confirmation && <ConfirmDialog title={confirmation.title} message={confirmation.message} confirmLabel={confirmation.confirmLabel} onCancel={() => setConfirmation(null)} onConfirm={() => { const run = confirmation.run; setConfirmation(null); run(); }} />}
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
          <section className="panel loading-panel" role="status">
            <Icon name="clock" />
            <h1>Loading your workspace</h1>
            <div className="skeleton" />
            <div className="skeleton short" />
          </section>
        )}
        {!state && !busy && authReady && (
          <section className="panel auth-panel sketch-host">
            <BackgroundSketch variant="notebook" placement="top-left" />
            <BackgroundSketch variant="graduation" placement="bottom-right" />
            <div className="page-heading">
              <Icon name="profile" />
              <h1>
                {config?.authRequired && !user
                  ? register
                    ? "Create your account"
                    : "Sign in"
                  : "Connect to your workspace"}
              </h1>
            </div>
            {config?.authRequired && firebaseAuth && !user ? (
              <form onSubmit={authenticate}>
                <label>
                  Email
                  <input
                    type="email"
                    autoComplete="email"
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
                </label>
                <div className="actions">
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
                    onClick={() => setRegister(!register)}
                  >
                    {register
                      ? "Already registered? Sign in"
                      : "Create a student account"}
                  </button>
                </div>
              </form>
            ) : (
              <div className="empty-state">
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
                  {state.semester}
                </p>
                <p className="page-subtitle">
                  {tabSubtitles[tabs.indexOf(tab)]}
                </p>
              </div>
              <div className="header-actions">
                {tab === tabs[0] && (
                  <button
                    className="button button-primary"
                    onClick={() => setTab(tabs[4])}
                  >
                    Open Learning Plan <Icon name="arrow" />
                  </button>
                )}
                {tab === tabs[1] && (
                  <>
                    <span
                      className={`save-state ${profileDirty ? "unsaved" : ""}`}
                    >
                      {profileDirty ? "Unsaved changes" : "Up to date"}
                    </span>
                    <button
                      className="button button-primary"
                      form="academic-profile"
                      disabled={
                        busy ||
                        (!!catalog.programmes?.length && !profile.programme)
                      }
                    >
                      Save & analyse
                    </button>
                    <button type="button" className="button button-quiet" disabled={busy} onClick={() => {
                      setConfirmation({ title: 'Reset academic profile?', message: 'This clears academic details, all recorded results, career choices, analysis history and the generated plan. Your timetable, saved learning activities and practice history will remain.', confirmLabel: 'Reset profile', run: () => void action('/api/profile/reset', 'POST') });
                    }}>Reset profile</button>
                  </>
                )}
                {tab === tabs[2] && (
                  <button
                    className="button button-primary"
                    disabled={busy || !(role?.skills.length || (!effectiveCareerId && state.retrievedCareer?.reviewStatus === "approved" && state.retrievedCareer?.verificationStatus === "source-checked" && state.retrievedCareer?.skills?.length))}
                    onClick={() => void action("/api/analyze", "POST")}
                  >
                    Run Analysis <Icon name="analysis" />
                  </button>
                )}
                {tab === tabs[3] && (
                  <button
                    className="button button-primary"
                    disabled={
                      busy ||
                      (!selected.length &&
                        !Object.keys(state.activities).length)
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
                )}
                {tab === tabs[4] && (
                  <button
                    className="button button-primary"
                    disabled={busy || !a || !config?.geminiConfigured}
                    title={
                      !a
                        ? "Complete skill analysis first"
                        : !config?.geminiConfigured
                          ? "Plan generation is not configured yet"
                          : undefined
                    }
                    onClick={() =>
                      void action("/api/plan", "POST", { mode: "gemini" })
                    }
                  >
                    Generate learning plan <Icon name="plan" />
                  </button>
                )}
              </div>
            </header>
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
              const setupStepsDone = [
                Boolean(state.profile.programme && state.profile.courses.length),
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
                      <li className={state.profile.programme && state.profile.courses.length ? "is-done" : ""}>
                        <span className="step-num">1</span>
                        <div>
                          <strong>Set programme, courses & timetable</strong>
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
                    className="summary-strip panel"
                    aria-label="Learning summary"
                  >
                    <div>
                      <span>Completed courses</span>
                      <strong>{state.completedCourseIds?.length ?? state.profile.courses.length}</strong>
                    </div>
                    <div>
                      <span>Career skills covered</span>
                      <strong>
                        {a
                          ? `${a.covered.length} / ${a.required}`
                          : "Awaiting analysis"}
                        {a && <small>{a.score}%</small>}
                      </strong>
                    </div>
                    <div>
                      <span>Activities in progress</span>
                      <strong>
                        {
                          Object.values(state.activities).filter(
                            (x) => x === "In Progress",
                          ).length
                        }
                      </strong>
                    </div>
                    <div>
                      <span>Timetable conflicts</span>
                      <strong>
                        {conflictingCourses.length}
                        <small>{uncheckedCourses.length} unchecked</small>
                      </strong>
                    </div>
                  </section>
                  <div className="overview-focal-grid">
                    <section className="panel readiness-panel sketch-host">
                      <BackgroundSketch
                        variant="graduation"
                        placement="bottom-right"
                      />
                      <div className="panel-heading">
                        <h2>Career readiness</h2>
                        <Icon name="analysis" />
                      </div>
                      <p className="career-name">{state.profile.comparisonCareerId ? role?.name : target}</p>
                      <strong
                        className={`score ${!a ? "score-unavailable" : ""}`}
                      >
                        {a ? `${a.score}%` : "Unavailable"}
                      </strong>
                      <p>
                        {a
                          ? `${a.covered.length} of ${a.required} career skills covered`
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
                        View Skill Breakdown <Icon name="arrow" />
                      </button>
                      {role && (
                        <p className="panel-note">
                          Based on {role.name}. Recorded coverage does not
                          verify proficiency.
                        </p>
                      )}
                      {a && (
                        <p className="panel-note">
                          Last calculated {dateLabel(a.date, true)}
                        </p>
                      )}
                    </section>
                    <section className="panel sketch-host continue-panel">
                      <BackgroundSketch
                        variant="roadmap"
                        placement="bottom-right"
                      />
                      <div className="panel-heading">
                        <h2>Continue learning</h2>
                        <span className="badge">{activeIds.length} active</span>
                      </div>
                      {nextId && item(nextId) ? (
                        <>
                          <div className="next-activity">
                            <span className="activity-marker">
                              <Icon name="plan" />
                            </span>
                            <div>
                              <span className="muted">
                                {state.activities[nextId]}
                              </span>
                              <h3>{item(nextId)!.name}</h3>
                              <div className="skill-tags">
                                {item(nextId)!.skills.map((id) => (
                                  <span key={id}>{skill(id)}</span>
                                ))}
                              </div>
                            </div>
                          </div>
                          <div className="actions">
                            {item(nextId)?.url ? (
                              <a
                                className="button button-secondary"
                                href={item(nextId)!.url}
                                target="_blank"
                                rel="noreferrer"
                              >
                                Continue learning <Icon name="arrow" />
                              </a>
                            ) : (
                              <button
                                className="button button-secondary"
                                onClick={() => setTab(tabs[4])}
                              >
                                View activity <Icon name="arrow" />
                              </button>
                            )}
                            <button
                              className="button button-quiet"
                              disabled={busy}
                              onClick={() =>
                                void action("/api/activity", "PATCH", {
                                  id: nextId,
                                  status: "Completed",
                                })
                              }
                            >
                              Mark completed <Icon name="check" />
                            </button>
                          </div>
                        </>
                      ) : (
                        <div className="empty-state">
                          <Icon name="plan" />
                          <h3>
                            {completedActivities
                              ? "Your selected activities are complete"
                              : "Choose your next activity"}
                          </h3>
                          <p>
                            Browse learning that addresses your skill gaps, then
                            add it to your plan.
                          </p>
                          <button
                            className="button button-secondary"
                            onClick={() => setTab(a ? tabs[3] : tabs[1])}
                          >
                            {a
                              ? "Browse recommendations"
                              : "Review academic profile"}
                            <Icon name="arrow" />
                          </button>
                        </div>
                      )}
                    </section>
                  </div>
                  <div className="overview-secondary-grid">
                    <div className="main-column">
                      <section className="panel sketch-host">
                        <BackgroundSketch
                          variant="compass"
                          placement="top-right"
                          className="bg-sketch--soft"
                        />
                        <div className="panel-heading">
                          <h2>Progress for {role?.name || target}</h2>
                          <span className="badge">
                            {chartHistory.length > 1
                              ? `${chartHistory.length} milestones`
                              : "Baseline"}
                          </span>
                        </div>
                        {chartHistory.length > 1 ? (
                          <>
                            <svg
                              className="progress-chart"
                              viewBox="0 0 640 195"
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
                                    x1="42"
                                    y1={150 - n * 1.2}
                                    x2="620"
                                    y2={150 - n * 1.2}
                                  />
                                  <text x="0" y={154 - n * 1.2}>
                                    {n}%
                                  </text>
                                </g>
                              ))}
                              <polygon
                                fill="url(#progress-area-fill)"
                                points={`42,150 ${chartHistory
                                  .map(
                                    (h, i) =>
                                      `${42 + (i * 578) / (chartHistory.length - 1)},${150 - h.score * 1.2}`,
                                  )
                                  .join(" ")} 620,150`}
                              />
                              <polyline
                                fill="none"
                                stroke="var(--purple)"
                                strokeWidth="2.25"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                points={chartHistory
                                  .map(
                                    (h, i) =>
                                      `${42 + (i * 578) / (chartHistory.length - 1)},${150 - h.score * 1.2}`,
                                  )
                                  .join(" ")}
                              />
                              {chartHistory.map((h, i) => {
                                const isLatest = i === chartHistory.length - 1;
                                return (
                                  <circle
                                    key={i}
                                    cx={42 + (i * 578) / (chartHistory.length - 1)}
                                    cy={150 - h.score * 1.2}
                                    r={isLatest ? 5 : 4}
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
                              <text x="42" y="180">
                                {dateLabel(chartHistory[0].date)}
                              </text>
                              <text x="620" y="180" textAnchor="end">
                                {dateLabel(chartHistory.at(-1)!.date)}
                              </text>
                            </svg>
                          </>
                        ) : (
                          <div className="baseline">
                            <strong>
                              {a ? `${a.score}%` : "Not calculated"}
                            </strong>
                            <p>
                              {chartHistory.length === 1
                                ? "Your starting point. Future changes in skill coverage will appear here."
                                : analysisFeedback.message}
                            </p>
                          </div>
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
                      </section>
                    </div>
                    <div className="side-column">
                      <section className="panel sketch-host">
                        <BackgroundSketch
                          variant="deskclock"
                          placement="bottom-right"
                        />
                        <div className="panel-heading">
                          <h2>This week</h2>
                          <Icon name="check" />
                        </div>
                        <p className="muted">
                          Week of {dateLabel(thisWeek + "T12:00:00")}
                        </p>
                        {goal && (
                          <>
                            <p className="goal-progress">
                              <strong>{weeklyCompleted}</strong> / {goal.target}{" "}
                              activities completed
                            </p>
                            <div className="coverage-track">
                              <span
                                style={{
                                  transform: `scaleX(${Math.min(1, weeklyCompleted / goal.target)})`,
                                }}
                              />
                            </div>
                          </>
                        )}
                        <form
                          className="goal-form"
                          onSubmit={(e) => {
                            e.preventDefault();
                            void action("/api/goal", "PUT", {
                              goal: { target: goalTarget, weekStart: thisWeek },
                            });
                          }}
                        >
                          <label>
                            Weekly activity target
                            <input
                              type="number"
                              min="1"
                              max="20"
                              step="1"
                              required
                              value={goalTarget}
                              onChange={(e) =>
                                setGoalTarget(Number(e.target.value))
                              }
                            />
                          </label>
                          <button
                            className="button button-secondary"
                            disabled={busy}
                          >
                            {goal ? "Update goal" : "Set goal"}
                          </button>
                        </form>
                        <p className="panel-note">
                          Counts activities you mark completed this week.
                        </p>
                      </section>
                      <section className="panel sketch-host">
                        <BackgroundSketch
                          variant="skilltree"
                          placement="bottom-right"
                        />
                        <div className="panel-heading">
                          <h2>Semester checks</h2>
                          <Icon name="calendar" />
                        </div>
                        <p>
                          {state.timetable.length} saved{" "}
                          {state.timetable.length === 1 ? "session" : "sessions"}{" "}
                          · {uncheckedCourses.length}{" "}
                          {uncheckedCourses.length === 1
                            ? "recommendation"
                            : "recommendations"}{" "}
                          unchecked
                        </p>
                        <details className="resource-details">
                          <summary>
                            Timetable checks for recommended courses
                          </summary>
                          {courseChecks.map((x) => (
                            <div className="check-result" key={x.id}>
                              <strong>{x.name}</strong>
                              {x.eligibility && <details><summary>{x.eligibility.status === 'eligible' ? 'Eligibility checked' : x.eligibility.status === 'ineligible' ? 'Not eligible' : 'Eligibility needs checking'}</summary><ul>{x.eligibility.reasons.map(reason => <li key={reason}>{reason}</li>)}</ul></details>}
                              <p>{x.recommendationReason} {x.kind === 'course' ? `${x.category || 'Course'} · ${x.credits} credits · ${(x.credits || 0) * 40} total SLT hours` : x.cost === 'free' ? 'Free learning' : 'Check provider pricing'}</p>
                              {warnings(x.conflicts)}
                            </div>
                          ))}
                          {!courseChecks.length && (
                            <p>No recommended course sessions to check.</p>
                          )}
                        </details>
                        <button
                          type="button"
                          className="button button-quiet"
                          onClick={openTimetable}
                        >
                          View timetable <Icon name="arrow" />
                        </button>
                      </section>
                    </div>
                  </div>
                </>
              );
            })()}
            {tab === tabs[1] && (
              <>
                <form
                  id="academic-profile"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void action("/api/profile", "PUT", { profile });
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
                  <div className="equal-grid academic-context-grid">
                    <section className="panel sketch-host academic-details-panel">
                      <BackgroundSketch variant="books" placement="bottom-right" />
                      <div className="panel-heading">
                        <h2>Academic details</h2>
                        <Icon name="profile" />
                      </div>
                      <div className="field-grid">
                        <label>
                          Programme
                          {catalog.programmes?.length ? (
                            <select
                              required
                              value={profile.programme}
                              onChange={(e) => {
                                const programmeId = e.target.value;
                                setSearch("");
                                const allowed =
                                  catalog.programmes?.find(
                                    (p) => p.id === programmeId,
                                  )?.requirements || [];
                                setProfile({
                                  ...changeCourses(profile.courses.filter((id) =>
                                    allowed.some((r) => r.courseId === id),
                                  )),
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
                        <label>
                          Current year of study
                          <select
                            value={profile.year}
                            onChange={(e) =>
                              setProfile({ ...profile, year: e.target.value })
                            }
                          >
                            {["1", "2", "3", "4"].map((y) => (
                              <option key={y}>{y}</option>
                            ))}
                          </select>
                        </label>
                      </div>
                      <p className="panel-note">
                        Your programme determines the courses available for
                        selection.
                      </p>
                      <div className="academic-save-hint">
                        <span className={`save-state ${profileDirty ? "unsaved" : ""}`}>
                          {profileDirty
                            ? "Unsaved edits — click Save & analyse in the header to update your skill analysis."
                            : "Profile synced with your latest skill-gap analysis."}
                        </span>
                      </div>
                    </section>
                    <section className="panel">
                      <div className="panel-heading">
                        <h2>Career direction</h2>
                        <Icon name="recommendations" />
                      </div>
                      <CareerPicker
                        careers={catalog.careers}
                        value={profile.careerTitle || ""}
                        onChange={(careerTitle, careerId) =>
                          setProfile({
                            ...profile, careerTitle, careerId,
                            comparisonCareerId: normalizeCareerTitle(careerTitle) === normalizeCareerTitle(profile.careerTitle) ? profile.comparisonCareerId : undefined
                          })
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
                          onRetry={() => void action("/api/career/related", "POST", { careerTitle: profile.careerTitle?.trim() })}
                          onSelect={careerId => void action("/api/career/comparison", "POST", { profile, careerId })} />}
                      {profile.comparisonCareerId && <div className="panel-note">
                        <p>Selected profile: <strong>{catalog.careers.find(career => career.id === profile.comparisonCareerId)?.name}</strong></p>
                        <button type="button" className="button button-quiet" disabled={busy}
                          onClick={() => void action("/api/career/comparison", "POST", { profile, careerId: "" })}>Remove comparison profile</button>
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
                    </section>
                  </div>
                  <section className="panel profile-full-card">
                    <div className="panel-heading">
                      <h2>Completed courses</h2>
                      <span className="badge">
                        {profile.courses.length} selected
                      </span>
                    </div>
                    <div className="equal-grid course-selection-grid">
                      <div>
                        <p className="field-description">
                          Choose courses you have already completed.
                        </p>
                        {!!catalog.programmes?.length && !profile.programme && (
                          <p className="inline-warning">
                            Select your programme to see its courses.
                          </p>
                        )}
                        <label>
                          Completed in
                          <select value={selectedYear} onChange={(e) => setPickerYear(e.target.value)}>
                            {studyYears.map(y => <option key={y} value={y}>Year {y}</option>)}
                          </select>
                        </label>
                        <details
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
                            {profile.courses.length
                              ? `${profile.courses.length} ${profile.courses.length === 1 ? "course" : "courses"} selected`
                              : "Select completed courses"}
                          </summary>
                          <div className="course-picker-panel">
                            <label>
                              Search course code or name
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
                                  No courses found.{" "}
                                  {profile.programme ||
                                    !catalog.programmes?.length
                                    ? "Try another code or name."
                                    : "Select your programme first."}
                                </p>
                              )}
                              {courseOptions.map((x) => (
                                <label className="check-row" key={x.id}>
                                  <input
                                    type="checkbox"
                                    checked={profile.courses.includes(x.id)}
                                    onChange={(e) =>
                                      setProfile(changeCourses(
                                        e.target.checked ? [...profile.courses, x.id] : profile.courses.filter(id => id !== x.id),
                                        e.target.checked ? { ...profile.courseYears, [x.id]: selectedYear } : profile.courseYears,
                                      ))
                                    }
                                  />
                                  <span>
                                    <strong>{x.id}</strong> {x.name}
                                    {catalog.programmes?.length && (
                                      <small>
                                        {programme?.requirements
                                          .find((r) => r.courseId === x.id)
                                          ?.category.replace(
                                            "field-elective",
                                            "field elective",
                                          )}{" "}
                                        · {x.credits} credits
                                      </small>
                                    )}
                                  </span>
                                </label>
                              ))}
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
                        </details>
                        <p className="panel-note">
                          Shared course selections are retained when you change
                          programme.
                        </p>
                      </div>
                      <div
                        className="selected-courses"
                        aria-label="Selected completed courses"
                      >
                        {profile.courses.length ? (
                          [...new Set([...Object.values(profile.courseYears || {}).sort(), ""])].map(year => {
                            const ids = profile.courses.filter(id => (profile.courseYears?.[id] || "") === year);
                            if (!ids.length) return null;
                            return (
                              <section key={year}>
                                <h3>{year ? `Year ${year}` : "Year unspecified"}</h3>
                                {ids.map(id => (
                                  <div className="selected-course" key={id}>
                                    <div>
                                      <strong>{id}</strong>
                                      <span>{item(id)?.name || "Course unavailable"}</span>
                                      <select aria-label={`Completion year for ${id}`} value={year}
                                        onChange={e => setProfile(changeCourses(profile.courses, { ...profile.courseYears, [id]: e.target.value }))}>
                                        {!year && <option value="">Year unspecified</option>}
                                        {year && !studyYears.includes(year) && <option value={year}>Year {year} (choose an earlier year)</option>}
                                        {studyYears.map(y => <option key={y} value={y}>Year {y}</option>)}
                                      </select>
                                    </div>
                                    <button type="button" className="icon-button" aria-label={`Remove ${id}`}
                                      onClick={() => setProfile(changeCourses(profile.courses.filter(x => x !== id)))}>
                                      <Icon name="close" />
                                    </button>
                                  </div>
                                ))}
                              </section>
                            );
                          })
                        ) : (
                          <div className="empty-state compact">
                            <Icon name="profile" />
                            <p>Your selected courses will appear here.</p>
                          </div>
                        )}
                      </div>
                    </div>
                    <p className="panel-note">
                      {profile.courses.length} selected. Saving replaces your
                      previous course selections.
                    </p>
                  </section>
                  {profileDetailsDirty && (
                    <p className="inline-warning profile-full-card">
                      Save changes to your programme, year or career before saving results.
                    </p>
                  )}
                  <div className="profile-full-card">
                    <LearningPlanning key={`results-${state.profile.programme}-${profileResetVersion}`} section="records" onDirtyChange={reportLearningDirty} data={state} courses={[...catalog.courses, ...catalog.resources]} completed={profile.courses} activities={state.activities} busy={busy || profileDetailsDirty} save={(path, method, body) => action(path, method, { ...body, selection: { courses: profile.courses, courseYears: profile.courseYears } })} read={request} />
                  </div>
                </form>
                <section
                  id="semester-timetable"
                  className="timetable-section"
                  aria-labelledby="semester-timetable-heading"
                >
                  <div className="section-divider-heading">
                    <div>
                      <h2 id="semester-timetable-heading">
                        <Icon name="calendar" /> My Semester Timetable
                      </h2>
                      <p className="panel-note">
                        Add your weekly classes for {semester} to automatically check recommended USM electives for clashes.
                      </p>
                    </div>
                  </div>
                  <section className="panel timetable-toolbar">
                    <label className="inline-label">
                      Semester
                      <input
                        value={semester}
                        maxLength={30}
                        onChange={(e) => setSemester(e.target.value)}
                      />
                    </label>
                    <div className="actions">
                      <span
                        className={`save-state ${timetableDirty ? "unsaved" : ""}`}
                      >
                        {timetableDirty
                          ? "Unsaved timetable changes"
                          : `${sessions.length} saved ${sessions.length === 1 ? "session" : "sessions"}`}
                      </span>
                      <div className="segmented" aria-label="Timetable view">
                        <button
                          type="button"
                          aria-pressed={timetableView === "week"}
                          onClick={() => setTimetableView("week")}
                        >
                          Week
                        </button>
                        <button
                          type="button"
                          aria-pressed={timetableView === "list"}
                          onClick={() => setTimetableView("list")}
                        >
                          List
                        </button>
                      </div>
                      <button
                        type="button"
                        className="button button-secondary"
                        ref={sessionAdd}
                        onClick={() => openSession()}
                      >
                        <Icon name="plus" />
                        Add session
                      </button>
                      <button
                        type="button"
                        className="button button-primary"
                        disabled={busy}
                        onClick={() =>
                          void action("/api/timetable", "PUT", {
                            semester,
                            timetable: sessions,
                          })
                        }
                      >
                        Save timetable & check conflicts
                      </button>
                    </div>
                  </section>
                  {sessionFormOpen && (
                    <section className="panel session-editor session-popover" role="dialog" aria-label="Session editor"
                      style={sessionPosition}
                      onKeyDown={event => { if (event.key === "Escape") closeSession(); }}>
                      <div className="panel-heading">
                        <h2>
                          {editingSession === null
                            ? "Add a weekly session"
                            : "Edit weekly session"}
                        </h2>
                        <button
                          type="button"
                          className="icon-button"
                          aria-label="Close session editor"
                          onClick={closeSession}
                        >
                          <Icon name="close" />
                        </button>
                      </div>
                      <form className="session-form" onSubmit={saveSession}>
                        <label>
                          Course
                          <input
                            ref={sessionCourse}
                            aria-label="Course"
                            required
                            list="timetable-courses"
                            maxLength={100}
                            value={entry.course}
                            onChange={(e) => {
                              const nextCourse = e.target.value;
                              setEntry({ ...entry, course: nextCourse });
                              const existing = courseColors[courseColorKey(nextCourse)];
                              if (existing) setEntryColor(existing);
                            }}
                          />
                          <datalist id="timetable-courses">
                            {(() => {
                              const seen = new Set<string>();
                              const choices: { value: string; label: string }[] = [];
                              const addChoice = (value: string, label: string) => {
                                const key = value.toLowerCase();
                                if (seen.has(key)) return;
                                seen.add(key);
                                choices.push({ value, label });
                              };
                              // 1. Current-year core courses not yet completed
                              for (const c of catalog.courses) {
                                if (timetableYearCourses.has(c.id) && !state.profile.courses.includes(c.id)) {
                                  addChoice(c.id, `Year ${state.profile.year} core · ${c.name}`);
                                }
                              }
                              // 2. Chosen USM courses & electives (in active plan / activities)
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
                              // 3. Chosen external courses (in active plan / activities)
                              for (const r of catalog.resources) {
                                if (chosenIds.has(r.id) && state.activities[r.id] !== "Completed") {
                                  addChoice(r.name, `External · ${r.provider || r.id}`);
                                }
                              }
                              return choices.map((choice) => (
                                <option key={choice.value} value={choice.value}>
                                  {choice.label}
                                </option>
                              ));
                            })()}
                          </datalist>
                        </label>
                        <label>
                          Class group
                          <input
                            maxLength={30}
                            value={entry.group}
                            onChange={(e) =>
                              setEntry({ ...entry, group: e.target.value })
                            }
                          />
                        </label>
                        <label>
                          Day
                          <select
                            value={entry.day}
                            onChange={(e) =>
                              setEntry({ ...entry, day: e.target.value })
                            }
                          >
                            {weekdays.map((day) => (
                              <option key={day}>{day}</option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Start
                          <input
                            type="time"
                            required
                            value={entry.start}
                            onChange={(e) =>
                              setEntry({ ...entry, start: e.target.value })
                            }
                          />
                        </label>
                        <label>
                          End
                          <input
                            type="time"
                            required
                            aria-invalid={!!sessionError}
                            aria-describedby={
                              sessionError ? "session-error" : undefined
                            }
                            value={entry.end}
                            onChange={(e) =>
                              setEntry({ ...entry, end: e.target.value })
                            }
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
                        {sessionError && (
                          <p
                            id="session-error"
                            className="field-error"
                            role="alert"
                          >
                            {sessionError}
                          </p>
                        )}
                        <div className="actions">
                          <button className="button button-secondary">
                            {editingSession === null
                              ? "Add to timetable"
                              : "Update session"}
                          </button>
                          {editingSession !== null && (
                            <button
                              type="button"
                              className="button button-quiet button-danger"
                              onClick={() => {
                                setSessions(sessions.filter((_, idx) => idx !== editingSession));
                                closeSession();
                              }}
                            >
                              Delete
                            </button>
                          )}
                          <button
                            type="button"
                            className="button button-quiet"
                            onClick={closeSession}
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                      <p className="panel-note">
                        Enter lectures, tutorials and labs separately. Save the
                        timetable to apply your edits and check recommendations.
                      </p>
                    </section>
                  )}
                  <div className="timetable-layout">
                    <TimetableCourseChecklist
                      courses={catalog.courses
                        .filter(course =>
                          timetableYearCourses.has(course.id) &&
                          !state.profile.courses.includes(course.id)
                        )
                        .map(course => ({ ...course, yearSuggested: true }))}
                      year={state.profile.year}
                      programme={savedProgramme?.name || state.profile.programme}
                      sessions={sessions}
                      saved={state.timetable.map(row => ({ ...row, semester: row.semester || state.semester }))}
                      semester={semester}
                    />
                    <section className="panel sketch-host">
                      <BackgroundSketch
                        variant="skilltree"
                        placement="top-right"
                      />
                      <div className="panel-heading">
                        <h2>Weekly schedule</h2>
                        <span className="badge">
                          {sessions.length}{" "}
                          {sessions.length === 1 ? "session" : "sessions"}
                        </span>
                      </div>
                      {!sessions.length && (
                        <div className="timetable-empty-hint">
                          <Icon name="calendar" />
                          <p>
                            Add your current semester classes to automatically detect clashes with recommended USM electives.
                          </p>
                        </div>
                      )}
                      {timetableView === "week" ? (
                        <TimetableGrid
                          sessions={sessions}
                          courseColors={courseColors}
                          onEdit={openSession}
                          onSelect={(range, anchor) => {
                            openSession(null, anchor);
                            setEntry({ ...blankSession(), ...range });
                          }}
                        />
                      ) : !sessions.length ? (
                        <p className="muted">Switch to Week view or click Add session to enter your first class.</p>
                      ) : (
                        <ul className="session-list">
                          {sessions.map((s, i) => (
                            <li key={i}>
                              <div
                                className="session-day"
                                data-color={courseColors[courseColorKey(s.course)] || "purple"}
                              >
                                <strong>{s.day.slice(0, 3)}</strong>
                                <span>{s.start}</span>
                              </div>
                              <div className="session-description">
                                <strong>{s.course}</strong>
                                <span>
                                  Group {s.group || "—"} · {s.start}–{s.end}
                                </span>
                              </div>
                              <div className="session-actions">
                                <button
                                  type="button"
                                  className="button button-quiet"
                                  aria-label={`Edit session ${i + 1}`}
                                  onClick={() => openSession(i)}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className="button button-quiet"
                                  aria-label={`Remove session ${i + 1}`}
                                  onClick={() =>
                                    setSessions(
                                      sessions.filter((_, j) => j !== i),
                                    )
                                  }
                                >
                                  Remove
                                </button>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>
                    <section className="panel sketch-host">
                      <BackgroundSketch
                        variant="deskclock"
                        placement="bottom-right"
                      />
                      <div className="panel-heading">
                        <h2>Recommendation checks</h2>
                        <span className="badge">
                          {conflictingCourses.length} conflicts
                        </span>
                      </div>
                      <p className="panel-note">
                        Checks use saved sessions and known course groups.
                        Adjacent sessions do not clash.
                      </p>
                      {timetableDirty && (
                        <p className="inline-warning">
                          Save your timetable to update these checks.
                        </p>
                      )}
                      {courseChecks.map((x) => (
                        <div className="check-result" key={x.id}>
                          <h3>{x.name}</h3>
                          {warnings(x.conflicts)}
                        </div>
                      ))}
                      {!courseChecks.length && (
                        <div className="empty-state compact">
                          <Icon name="clock" />
                          <p>
                            No recommended courses to check yet. Courses without
                            published sessions remain unchecked.
                          </p>
                        </div>
                      )}
                    </section>
                  </div>
                </section>
              </>
            )}
            {tab === tabs[2] && (
              <>
                <section className="panel sketch-host">
                  <BackgroundSketch variant="notebook" placement="top-right" />
                  <div className="panel-heading">
                    <h2>Analysis inputs</h2>
                    <span className={`badge ${a ? "badge-success" : ""}`}>
                      {a ? "Calculated" : "Awaiting analysis"}
                    </span>
                  </div>
                  <dl className="metadata analysis-metadata">
                    <div>
                      <dt>Career goal</dt>
                      <dd>{target}</dd>
                    </div>
                    <div>
                      <dt>{state.profile.comparisonCareerId ? "Comparison profile" : "Assessment profile"}</dt>
                      <dd>
                        {role?.name ||
                          (state.retrievedCareer
                            ? `${state.retrievedCareer.canonicalTitle} (source profile)`
                            : "Not selected")}
                      </dd>
                    </div>
                    <div>
                      <dt>Completed courses</dt>
                      <dd>
                        {state.profile.courses.length
                          ? state.profile.courses.join(", ")
                          : "None selected"}
                      </dd>
                    </div>
                    <div>
                      <dt>Last calculated</dt>
                      <dd>{a ? dateLabel(a.date, true) : "Not calculated"}</dd>
                    </div>
                  </dl>
                  <details className="resource-details">
                    <summary>Review saved course outcomes</summary>
                    {reviewCourse ? (
                      <div className="outcome-review">
                        <div className="outcome-toolbar">
                          <label>
                            Course to review
                            <select
                              value={reviewCourse.id}
                              onChange={(event) => {
                                setReviewCourseId(event.target.value);
                              }}
                            >
                              {reviewCourses.map((course) => (
                                <option key={course.id} value={course.id}>
                                  {course.id} — {course.name}
                                </option>
                              ))}
                            </select>
                          </label>
                          <span className="badge">
                            {reviewCourses.length} saved{" "}
                            {reviewCourses.length === 1 ? "course" : "courses"}
                          </span>
                        </div>
                        <div
                          className="outcome-content"
                          key={reviewCourse.id}
                          tabIndex={0}
                          role="region"
                          aria-label={`Course outcomes for ${reviewCourse.id}`}
                        >
                          <h3>
                            {reviewCourse.id} — {reviewCourse.name}
                          </h3>
                          <h4>Learning outcomes</h4>
                          {reviewCourse.outcomes?.length ? (
                            <ol className="outcome-list">
                              {reviewCourse.outcomes.map((outcome, index) => (
                                <li key={index}>{outcome}</li>
                              ))}
                            </ol>
                          ) : (
                            <p>
                              No learning outcomes have been recorded for this
                              course.
                            </p>
                          )}
                          <details className="course-description resource-details">
                            <summary>Course description</summary>
                            <p>{reviewCourse.description}</p>
                          </details>
                          <dl className="metadata">
                            <div>
                              <dt>Accepted skill mappings</dt>
                              <dd>
                                {reviewCourse.skills.map(skill).join(", ") ||
                                  "Awaiting reviewed mappings"}
                              </dd>
                            </div>
                            <div>
                              <dt>Prerequisites</dt>
                              <dd>
                                {reviewCourse.prerequisiteStatus ===
                                  "Not transcribed"
                                  ? "Not verified yet"
                                  : reviewCourse.prerequisites
                                    .map((id) => item(id)?.name || id)
                                    .join(", ") || "None listed"}
                              </dd>
                            </div>
                          </dl>
                          <p className="source">
                            Source: {reviewCourse.source}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <p>Select completed courses on Academic Profile.</p>
                    )}
                  </details>
                </section>
                {!a ? (
                  <section className="panel empty-state sketch-host">
                    <BackgroundSketch variant="books" placement="bottom-left" />
                    <BackgroundSketch
                      variant="magnifying"
                      placement="bottom-right"
                    />
                    <Icon name="analysis" />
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
                ) : (
                  <>
                    <section className="panel coverage-summary">
                      <div>
                        <strong>{a.score}%</strong>
                        <span>
                          {a.covered.length} of {a.required} career skills
                          covered
                        </span>
                      </div>
                      <p>
                        Based on NLP matches to documented course outcomes. Similarity indicates learning coverage and does not verify proficiency.
                      </p>
                      <button
                        className="button button-secondary"
                        onClick={() => {
                          setResourceSkill("");
                          setTab(tabs[3]);
                        }}
                      >
                        View recommendations <Icon name="arrow" />
                      </button>
                    </section>
                    <div className="equal-grid skills-comparison-grid">
                      <section className="panel sketch-host">
                        <BackgroundSketch
                          variant="graduation"
                          placement="bottom-right"
                        />
                        <div className="panel-heading">
                          <h2>Matched Skills</h2>
                          <span className="badge badge-success">
                            {a.covered.length}
                          </span>
                        </div>
                        {!a.covered.length && (
                          <div className="empty-state compact">
                            <p>
                              No covered skills yet. Accepted matches will
                              appear here with their supporting evidence.
                            </p>
                          </div>
                        )}
                        {a.covered.map((id) => (
                          <details className="skill-row" key={id}>
                            <summary>
                              <Icon name="check" />
                              <span>{skill(id)} — View Evidence</span>
                              <span className="row-count">
                                {a.sources[id].length}{" "}
                                {a.sources[id].length === 1
                                  ? "source"
                                  : "sources"}
                              </span>
                            </summary>
                            <div className="detail-body">
                              {a.sources[id].map((source, i) => (
                                <div className="evidence-source" key={i}>
                                  <h3>{source.kind === "course" ? `Course: ${source.id} — ${source.name}` : source.name}{source.completionYear && ` · Year ${source.completionYear}`}</h3>
                                  {source.matches && (
                                    <p className="source">
                                      {source.matches.map(match => match.method === "phrase"
                                        ? "Phrase match"
                                        : `Semantic similarity · ${match.score.toFixed(3)}`).join(" · ")}
                                    </p>
                                  )}
                                  {source.evidence.map((text, j) => (
                                    <blockquote key={j}>{text}</blockquote>
                                  ))}
                                  <p className="source">{source.source}</p>
                                </div>
                              ))}
                            </div>
                          </details>
                        ))}
                      </section>
                      <section className="panel sketch-host">
                        <BackgroundSketch
                          variant="compass"
                          placement="bottom-right"
                        />
                        <div className="panel-heading">
                          <h2>Missing Skills</h2>
                          <span className="badge">{a.missing.length}</span>
                        </div>
                        {!a.missing.length && (
                          <div className="empty-state compact">
                            <Icon name="check" />
                            <p>
                              All listed career skills are covered by your
                              recorded learning.
                            </p>
                          </div>
                        )}
                        {a.missing.map((id) => (
                          <details className="skill-row" key={id}>
                            <summary>
                              <Icon name="plus" />
                              <span>{skill(id)}</span>
                            </summary>
                            <div className="detail-body">
                              <p>
                                Your completed learning has no accepted mapping
                                for this skill yet.
                              </p>
                              <button
                                className="button button-secondary"
                                onClick={() => {
                                  setResourceSkill(id);
                                  setTab(tabs[3]);
                                }}
                              >
                                Find relevant learning <Icon name="arrow" />
                              </button>
                            </div>
                          </details>
                        ))}
                        {a.missing.length > 0 && (
                          <div className="panel-footer-action">
                            <button
                              type="button"
                              className="button button-quiet"
                              onClick={() => {
                                setResourceSkill("");
                                setTab(tabs[3]);
                              }}
                            >
                              View recommendations for missing skills{" "}
                              <Icon name="arrow" />
                            </button>
                          </div>
                        )}
                      </section>
                    </div>
                  </>
                )}

                <section className="panel sketch-host">
                  <BackgroundSketch variant="books" placement="top-right" />
                  <div className="panel-heading">
                    <h2>Course matching details</h2>
                    {reviewCourse && (
                      <span className="badge">
                        {reviewCourse.id} · {reviewCourse.outcomes?.length || 0}{" "}
                        {reviewCourse.outcomes?.length === 1 ? "CLO" : "CLOs"}
                      </span>
                    )}
                  </div>
                  <p className="panel-note">
                    Phrase coverage is the percentage of CLOs containing the skill
                    or an alias. Semantic similarity compares meaning. These
                    percentages do not measure proficiency or confidence.
                  </p>
                  {reviewCourses.length ? (() => {
                    const comparisons =
                      state.nlpMappings?.comparisons?.[reviewCourse?.id || ""] || [];
                    const matchedCount = comparisons.filter((c) => c.matched).length;
                    return (
                      <>
                        <div className="matching-header-bar">
                          <label>
                            Course matching breakdown
                            <select
                              value={reviewCourse?.id || ""}
                              onChange={(e) => setReviewCourseId(e.target.value)}
                            >
                              {reviewCourses.map((course) => (
                                <option key={course.id} value={course.id}>
                                  {course.id} — {course.name}
                                </option>
                              ))}
                            </select>
                          </label>
                          <div className="matching-summary-strip" aria-label="Course matching summary">
                            <div>
                              <span>CLOs analysed</span>
                              <strong>{reviewCourse?.outcomes?.length || 0}</strong>
                            </div>
                            <div>
                              <span>Matched skills</span>
                              <strong>
                                {matchedCount} / {comparisons.length}
                              </strong>
                            </div>
                          </div>
                        </div>
                        <div className="matching-breakdown" role="region" aria-label="Skill comparisons" tabIndex={0}>
                          {comparisons.map((comparison) => {
                            const scorePercent = comparison.method === "phrase"
                              ? comparison.phraseCoverage
                              : comparison.semanticSimilarity !== null
                                ? Math.round(comparison.semanticSimilarity * 1000) / 10
                                : comparison.phraseCoverage;
                            return (
                              <details
                                className={`skill-row matching-card ${comparison.matched ? "is-matched" : ""}`}
                                key={comparison.name}
                              >
                                <summary>
                                  <strong className="matching-skill-name">
                                    {comparison.name}
                                  </strong>
                                  <div className="matching-badges">
                                    <span
                                      className={`badge ${comparison.matched ? "badge-success" : ""}`}
                                    >
                                      {comparison.matched
                                        ? comparison.method === "phrase"
                                          ? "Phrase match"
                                          : "Semantic match"
                                        : comparison.semanticSimilarity === null
                                          ? "Not assessed"
                                          : "Below threshold"}
                                    </span>
                                    <span className="badge matching-score-pill">
                                      {scorePercent}%
                                    </span>
                                  </div>
                                </summary>
                                <div className="detail-body">
                                  <div className="matching-metrics">
                                    <div>
                                      <span>Phrase coverage</span>
                                      <strong>
                                        {comparison.phraseCoverage}% ({comparison.phraseCloCount}/{comparison.cloCount} CLOs)
                                      </strong>
                                    </div>
                                    <div>
                                      <span>Semantic similarity</span>
                                      <strong>
                                        {comparison.semanticSimilarity === null
                                          ? "Unavailable"
                                          : `${(comparison.semanticSimilarity * 100).toFixed(1)}%`}
                                        <small> (min {(comparison.threshold * 100).toFixed(0)}%)</small>
                                      </strong>
                                    </div>
                                  </div>
                                  <div className="matching-meter" aria-hidden="true">
                                    <span
                                      className={comparison.matched ? "is-matched" : ""}
                                      style={{
                                        transform: `scaleX(${Math.min(1, Math.max(0, scorePercent / 100))})`,
                                      }}
                                    />
                                  </div>
                                  {comparison.closestEvidence && (
                                    <div className="matching-evidence">
                                      <p className="matching-evidence-label">Supporting CLO evidence</p>
                                      <blockquote>{comparison.closestEvidence}</blockquote>
                                    </div>
                                  )}
                                  {!comparison.matched && (
                                    <p className="panel-note">
                                      This comparison contributes no skill coverage.
                                    </p>
                                  )}
                                </div>
                              </details>
                            );
                          })}
                          {!comparisons.length && (
                            <div className="empty-state compact">
                              <Icon name="analysis" />
                              <p>Run Analysis to load the matching breakdown for this course.</p>
                            </div>
                          )}
                        </div>
                      </>
                    );
                  })() : (
                    <div className="empty-state compact">
                      <Icon name="profile" />
                      <p>Select completed courses on Academic Profile to inspect their matches.</p>
                      <button
                        type="button"
                        className="button button-quiet"
                        onClick={() => setTab(tabs[1])}
                      >
                        Open Academic Profile <Icon name="arrow" />
                      </button>
                    </div>
                  )}
                </section>
              </>
            )}
            {tab === tabs[3] && (
              <>
                <section
                  className="panel filter-panel"
                  aria-label="Recommendation filters"
                >
                  <label>
                    Search learning
                    <div className="search-field">
                      <Icon name="search" />
                      <input
                        type="search"
                        placeholder="Course, resource or provider"
                        value={resourceSearch}
                        onChange={(e) => setResourceSearch(e.target.value)}
                      />
                    </div>
                  </label>
                  <label>
                    Learning type
                    <select
                      value={resourceType}
                      onChange={(e) => setResourceType(e.target.value)}
                    >
                      <option value="all">All learning</option>
                      <option value="course">USM courses</option>
                      <option value="external">External resources</option>
                    </select>
                  </label>
                  <label>
                    Skill
                    <select
                      value={resourceSkill}
                      onChange={(e) => setResourceSkill(e.target.value)}
                    >
                      <option value="">All missing skills</option>
                      {a?.missing.map((id) => (
                        <option key={id} value={id}>
                          {skill(id)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Timetable
                    <select
                      value={resourceSchedule}
                      onChange={(e) => setResourceSchedule(e.target.value)}
                    >
                      <option value="all">All statuses</option>
                      <option value="clear">No conflict detected</option>
                      <option value="conflict">Has a conflict</option>
                      <option value="unchecked">Not checked</option>
                    </select>
                  </label>
                </section>
                {!a && (
                  <section className="panel context-note sketch-host">
                    <BackgroundSketch
                      variant="compass"
                      placement="bottom-right"
                    />
                    <Icon name="analysis" />
                    <div>
                      <h2>Run skill-gap analysis first</h2>
                      <p>
                        {analysisFeedback.message}
                      </p>
                      <button
                        className="button button-secondary"
                        onClick={() => setTab(tabs[2])}
                      >
                        View analysis <Icon name="arrow" />
                      </button>
                    </div>
                  </section>
                )}
                {a && !recommendations.length && (
                  <section className="panel empty-state sketch-host">
                    <BackgroundSketch
                      variant="magnifying"
                      placement="bottom-right"
                    />
                    <Icon name="search" />
                    <h2>No matching learning</h2>
                    <p>
                      {state.recommendations.length
                        ? "Try a different search or filter."
                        : a.missing.length
                          ? "There are no reviewed resources for these gaps in the current catalogue."
                          : "Your recorded learning covers all the skills in this career profile."}
                    </p>
                    {!!state.recommendations.length && (
                      <button
                        className="button button-quiet"
                        onClick={() => {
                          setResourceSearch("");
                          setResourceType("all");
                          setResourceSkill("");
                          setResourceSchedule("all");
                        }}
                      >
                        Clear filters
                      </button>
                    )}
                  </section>
                )}
                {recommendations.length > 0 && (
                  <section className="panel sketch-host">
                    <BackgroundSketch variant="compass" placement="top-right" />
                    <div className="panel-heading">
                      <h2>Learning opportunities</h2>
                      <div className="actions">
                        <span className="badge">
                          {recommendations.length} results ·{" "}
                          {selectedRecommendationCount} selected
                        </span>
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
                      </div>
                    </div>
                    <p className="panel-note">
                      University options first, then free supplementary learning. Ranked within each group by missing skills addressed.
                      Review prerequisites before adding a course.
                    </p>
                    <div className="recommendation-list">
                      {recommendations.map((x) => (
                        <article className="learning-row" key={x.id}>
                          <div className="learning-row-heading">
                            <label className="check-row">
                              <input
                                type="checkbox"
                                disabled={x.eligibility?.status === "ineligible" && !selected.includes(x.id)}
                                checked={selected.includes(x.id)}
                                onChange={(e) =>
                                  setSelected(
                                    e.target.checked
                                      ? [...selected, x.id]
                                      : selected.filter((id) => id !== x.id),
                                  )
                                }
                              />
                              <strong>{x.name}</strong>
                            </label>
                            <div className="actions">
                              <span className="badge">
                                {x.kind === "course"
                                  ? "USM course"
                                  : x.provider || "External resource"}
                              </span>
                              <span
                                className={`badge ${selected.includes(x.id) ? "badge-success" : ""}`}
                              >
                                {selected.includes(x.id) ? "Selected" : "Add to plan"}
                              </span>
                            </div>
                          </div>
                          <div className="learning-description">
                            <p className="rec-summary-line">
                              {x.kind === "course" && (
                                <span className="course-code">{x.id} · </span>
                              )}
                              <span className="badge">
                                Addresses {x.addressed?.length} of{" "}
                                {a?.missing.length} missing{" "}
                                {a?.missing.length === 1 ? "skill" : "skills"}
                              </span>
                            </p>
                            <div className="skill-tags">
                              {x.addressed?.map((id) => (
                                <span key={id}>{skill(id)}</span>
                              ))}
                            </div>
                            {!!x.unmet?.length && (
                              <p className="inline-warning">
                                Prerequisites still to complete:{" "}
                                {x.unmet.join(", ")}
                              </p>
                            )}
                            {warnings(x.conflicts)}
                            {details(x)}
                          </div>
                        </article>
                      ))}
                    </div>
                  </section>
                )}
                {selectionsDirty && (
                  <div className="panel selection-summary">
                    <Icon name="check" />
                    <p>
                      {selected.length} activities selected. Save to update your
                      learning plan.
                    </p>
                    <button
                      className="button button-quiet"
                      onClick={() => setSelected(Object.keys(state.activities))}
                    >
                      Reset selection
                    </button>
                  </div>
                )}
              </>
            )}
            {tab === tabs[4] && (
              <>
                <section className="panel plan-toolbar">
                  <div>
                    <span className="badge">{planStatus}</span>
                    {a && !config?.geminiConfigured && (
                      <p className="panel-note">
                        Plan generation is unavailable. Preview your plan to
                        continue.
                      </p>
                    )}
                    <p>
                      {planIds.length}{" "}
                      {planIds.length === 1 ? "activity" : "activities"} ·{" "}
                      {planCompleted} completed · {planIds.length - planCompleted}{" "}
                      remaining
                    </p>
                  </div>
                  <div className="actions">
                    <button
                      type="button"
                      className="button button-secondary"
                      disabled={busy || !a}
                      onClick={() =>
                        void action("/api/plan", "POST", { mode: "local" })
                      }
                    >
                      Preview without AI
                    </button>
                    <button
                      type="button"
                      className="button button-quiet"
                      onClick={() => setTab(tabs[3])}
                    >
                      Add learning <Icon name="plus" />
                    </button>
                  </div>
                </section>
                <LearningPlanning key={`planning-${state.profile.programme}`} section="plan" onDirtyChange={reportLearningDirty} data={state} courses={[...catalog.courses, ...catalog.resources]} completed={state.profile.courses} activities={state.activities} busy={busy} save={action} read={request} />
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
                    <p>
                      {analysisFeedback.message}
                    </p>
                  </section>
                )}
                {!planIds.length && !state.profile.courses.length ? (
                  <section className="panel empty-state sketch-host">
                    <BackgroundSketch
                      variant="notebook"
                      placement="bottom-left"
                    />
                    <BackgroundSketch
                      variant="roadmap"
                      placement="bottom-right"
                    />
                    <Icon name="plan" />
                    <h2>Build your learning plan</h2>
                    <p>
                      Select recommended learning, then generate an ordered plan
                      or preview it without AI.
                    </p>
                    <button
                      className="button button-secondary"
                      onClick={() => setTab(a ? tabs[3] : tabs[1])}
                    >
                      {a ? "Browse recommendations" : "Review academic profile"}
                      <Icon name="arrow" />
                    </button>
                  </section>
                ) : (
                  <section className="panel sketch-host">
                    <BackgroundSketch variant="roadmap" placement="top-right" />
                    <div className="panel-heading">
                      <h2>Learning activities</h2>
                      <label className="inline-label">
                        Show
                        <select
                          value={activityFilter}
                          onChange={(e) => setActivityFilter(e.target.value)}
                        >
                          <option value="all">All activities</option>
                          <option value="active">Active</option>
                          <option value="completed">Completed</option>
                        </select>
                      </label>
                    </div>
                    <p className="panel-note">
                      Completion is self-reported. Only accepted skill mappings
                      contribute to readiness.
                    </p>
                    <LearningPlanTracks
                      university={trackItems.filter(x => x.kind === "course").map(x => ({
                        item: x,
                        category: courseCategories[savedProgramme?.requirements.find(r => r.courseId === x.id)?.category || ""] || "Other USM courses",
                      }))}
                      external={trackItems.filter(x => x.kind === "external").map(x => ({
                        ...x,
                        completed: state.activities[x.id] === "Completed",
                        skills: role?.source
                          ? [...new Set((planMatches?.[x.id] || []).map(match => match.skillId))]
                          : x.skills,
                      }))}
                      missingSkills={a?.missing || []}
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
                                      {x.credits} credits · {x.credits * 40} h SLT
                                    </span>
                                  )}
                                  {isExternal && x.durationHours != null && (
                                    <span className="badge">{x.durationHours} h</span>
                                  )}
                                  {(completed || status) && (
                                    <span
                                      className={`badge ${completed ? "badge-success" : ""}`}
                                    >
                                      {completed ? "Completed" : status}
                                    </span>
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
                                  (status === "Completed"
                                    ? "Recorded learning activity"
                                    : "Selected for your learning plan")}
                              </p>
                              {warnings(
                                p?.conflicts || state.activityChecks?.[id],
                              )}
                              {isExternal ? details(x) : (
                                <details className="resource-details course-outcomes">
                                  <summary>Course learning outcomes</summary>
                                  {!x.outcomes?.length && <p className="muted">No published outcomes in the catalogue.</p>}
                                  {!!x.outcomes?.length && (
                                    <ol>
                                      {x.outcomes.map((outcome, index) => {
                                        const matched = role?.source
                                          ? (planMatches?.[id] || [])
                                            .filter(match => outcome.includes(match.evidence))
                                            .map(match => match.skillId)
                                          : x.skills.filter(skillId => x.skillEvidence?.[skillId]?.outcomeIndices?.includes(index));
                                        return (
                                          <li key={index}>
                                            <p>{outcome}</p>
                                            {!!matched.length && <div className="skill-tags">{[...new Set(matched)].map(skillId => <span key={skillId}>{skill(skillId)}</span>)}</div>}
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
                              {!isExternal && !status && !completed && (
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
                              {!isExternal && (status || completed) && (
                                <button type="button" className="button button-secondary" onClick={() => setTab(tabs[1])}>
                                  {completed ? "Review academic record" : "Record course result"}
                                </button>
                              )}
                              {!isExternal && (
                                <span className="muted">{completed ? "Course completed" : "Course result pending"}</span>
                              )}
                              {isExternal && (
                                <button type="button" className="button button-secondary" disabled={busy}
                                  onClick={completed
                                    ? () => void action("/api/activity", "PATCH", { id, status: "Pending" })
                                    : markComplete}>
                                  {completed ? "Undo completion" : "Mark complete"}
                                </button>
                              )}
                              {x.url && (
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
            {failed && state && (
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
