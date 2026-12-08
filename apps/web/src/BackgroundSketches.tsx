export type SketchVariant =
  | "notebook"
  | "compass"
  | "graduation"
  | "skilltree"
  | "books"
  | "roadmap"
  | "deskclock"
  | "magnifying";

export type SketchPlacement =
  | "header-right"
  | "top-right"
  | "top-left"
  | "bottom-right"
  | "bottom-left";

const viewBoxes: Record<SketchVariant, string> = {
  notebook: "0 0 240 180",
  compass: "0 0 260 180",
  graduation: "0 0 240 180",
  skilltree: "0 0 250 185",
  books: "0 0 245 180",
  roadmap: "0 0 250 180",
  deskclock: "0 0 240 180",
  magnifying: "0 0 245 180",
};

const sketches: Record<SketchVariant, React.ReactNode> = {
  /* Open academic notebook / textbook with a sharpened wooden pencil and fine page hatching */
  notebook: (
    <>
      <path d="M24 140 C58 130, 88 131, 114 142 C142 131, 174 130, 208 140 L214 148 C178 139, 144 140, 114 150 C86 140, 52 139, 18 148 Z" />
      <path d="M114 52 C114 82, 114 114, 114 146" />
      <path d="M28 54 C56 44, 88 45, 114 56 L114 142 C88 131, 56 130, 24 140 Z" />
      <path d="M31 48 C58 39, 89 40, 114 51" strokeDasharray="3 4" />
      <path d="M114 56 C142 45, 174 44, 202 54 L208 140 C174 130, 142 131, 114 142 Z" />
      <path d="M114 51 C141 40, 172 39, 199 48" strokeDasharray="3 4" />
      <path d="M26 144 C56 135, 86 136, 114 146 C143 136, 174 135, 206 144" />
      <path d="M34 65 C58 58, 82 59, 102 66" />
      <path d="M34 78 C58 71, 82 72, 100 79" />
      <path d="M34 91 C56 85, 78 85, 96 92" />
      <path d="M33 104 C56 98, 80 99, 101 106" />
      <path d="M33 117 C54 111, 74 112, 90 118" />
      <path d="M126 66 C148 59, 172 58, 192 65" />
      <path d="M126 79 C146 72, 168 72, 188 78" />
      <rect x="128" y="89" width="54" height="28" rx="2" />
      <path d="M134 109 L145 98 L156 105 L174 94" />
      <circle cx="174" cy="94" r="2" />
      <path d="M107 62 L113 68 M107 72 L113 78 M107 82 L113 88 M107 92 L113 98 M107 102 L113 108 M107 112 L113 118 M107 122 L113 128" />
      <path d="M115 68 L121 62 M115 78 L121 72 M115 88 L121 82 M115 98 L121 92 M115 108 L121 102 M115 118 L121 112" />
      <path d="M150 38 L216 14 L222 25 L156 49 L142 47 Z" />
      <path d="M150 38 L156 49" />
      <path d="M142 47 L147 45" />
      <path d="M204 18 L210 29 M209 16 L215 27" />
      <path d="M160 39 L202 24" strokeDasharray="2 3" />
    </>
  ),

  /* Compass rose & winding dotted career pathway with milestone waypoints */
  compass: (
    <>
      <circle cx="176" cy="86" r="56" />
      <circle cx="176" cy="86" r="49" strokeDasharray="4 4" />
      <circle cx="176" cy="86" r="6" />
      <path d="M170 30 C170 21, 182 21, 182 30" />
      <circle cx="176" cy="21" r="6" />
      <path d="M176 30 L176 38 M176 134 L176 142 M120 86 L128 86 M224 86 L232 86" />
      <path d="M136 46 L142 52 M210 120 L216 126 M216 46 L210 52 M142 120 L136 126" />
      <path d="M176 42 L185 77 L220 86 L185 95 L176 130 L167 95 L132 86 L167 77 Z" />
      <path d="M176 42 L176 80 M176 92 L176 130 M132 86 L170 86 M182 86 L220 86" />
      <path d="M176 52 L180 56 M176 60 L182 66 M176 68 L184 76" />
      <path d="M188 86 L194 92 M197 86 L202 91 M206 86 L210 89" />
      <path d="M176 120 L172 116 M176 112 L170 106 M176 104 L168 96" />
      <path d="M164 86 L158 80 M155 86 L150 81 M146 86 L142 83" />
      <path
        d="M16 154 C42 150, 48 118, 76 114 C104 110, 96 74, 126 66"
        strokeDasharray="4 5"
      />
      <path
        d="M22 162 C48 156, 56 126, 84 122 C110 118, 108 86, 134 78"
        strokeDasharray="1 5"
      />
      <circle cx="20" cy="154" r="4" />
      <circle cx="76" cy="114" r="5" />
      <circle cx="76" cy="114" r="2" />
      <path d="M98 95 L98 76 L112 81 L98 86" />
      <path d="M26 76 C40 62, 62 58, 78 66" />
      <path d="M34 86 C46 75, 62 72, 74 78" />
    </>
  ),

  /* Graduation mortarboard cap & ribbon-tied diploma scroll */
  graduation: (
    <>
      <path d="M34 68 L124 34 L214 66 L124 100 Z" />
      <path d="M38 71 L124 104 L210 69" />
      <path d="M74 84 L74 118 C96 131, 152 131, 174 118 L174 84" />
      <path d="M74 110 C98 122, 150 122, 174 110" strokeDasharray="3 4" />
      <path d="M84 96 L84 116 M92 100 L92 120 M100 103 L100 122 M154 102 L154 121 M162 98 L162 118" />
      <circle cx="124" cy="66" r="3.5" />
      <path d="M127 67 C154 71, 178 78, 192 94 C196 101, 197 110, 196 120" />
      <path d="M192 120 L200 120 L203 138 L189 138 Z" />
      <path d="M193 125 L192 138 M196 124 L196 138 M199 125 L200 138" />
      <path d="M52 146 L174 134 C180 134, 184 140, 184 147 C184 154, 180 160, 174 160 L52 172" />
      <ellipse cx="52" cy="159" rx="7" ry="13" />
      <path d="M50 154 C53 156, 54 162, 51 165" />
      <path d="M110 140 C114 148, 114 158, 111 166" />
      <path d="M118 139 C122 147, 122 157, 119 165" />
      <path d="M114 165 L106 177 M118 164 L128 175" />
    </>
  ),

  /* Branching skill-tree growing from a structured calendar / timetable grid */
  skilltree: (
    <>
      <rect x="116" y="88" width="114" height="78" rx="4" />
      <path d="M116 106 L230 106 M116 126 L230 126 M116 146 L230 146" />
      <path d="M144 88 L144 166 M173 88 L173 166 M202 88 L202 166" />
      <path d="M138 82 L138 92 M173 82 L173 92 M208 82 L208 92" />
      <path d="M148 110 L169 110 L169 122 L148 122 Z" />
      <path d="M151 122 L160 110 M158 122 L167 110" />
      <path d="M177 130 L198 130 L198 142 L177 142 Z" />
      <path d="M180 142 L189 130 M187 142 L196 130" />
      <path d="M206 110 L226 110 L226 122 L206 122 Z" />
      <path d="M209 122 L218 110 M216 122 L224 110" />
      <path d="M58 164 C58 136, 62 114, 72 90" />
      <path d="M62 128 C46 118, 34 106, 26 88" />
      <path d="M66 108 C84 96, 98 84, 110 66" />
      <path d="M72 90 C68 68, 72 48, 84 32" />
      <path d="M70 72 C56 62, 46 54, 38 42" />
      <circle cx="58" cy="164" r="5" />
      <circle cx="26" cy="84" r="7" />
      <circle cx="26" cy="84" r="3" />
      <circle cx="36" cy="38" r="6" />
      <circle cx="86" cy="28" r="8" />
      <circle cx="86" cy="28" r="3.5" />
      <circle cx="114" cy="62" r="7" />
      <circle cx="114" cy="62" r="2.5" />
      <path d="M94 31 C116 34, 134 44, 146 66" strokeDasharray="3 4" />
      <circle cx="150" cy="70" r="3.5" />
    </>
  ),

  /* Stack of university textbooks with reading spectacles, bookmark ribbon, and page hatching */
  books: (
    <>
      {/* Bottom thick reference volume */}
      <path d="M24 134 L196 134 C202 134, 206 140, 206 148 C206 156, 202 162, 196 162 L24 162 Z" />
      <path d="M36 134 L36 162 M44 134 L44 162 M176 134 L176 162" />
      <path d="M180 142 L201 142 M180 148 L203 148 M180 154 L201 154" />
      <path d="M56 144 L158 144 M56 152 L134 152" />
      {/* Middle course handbook volume (slightly offset) */}
      <path d="M40 104 L212 104 L212 134 L40 134 C32 134, 28 128, 28 119 C28 110, 32 104, 40 104 Z" />
      <path d="M42 112 L58 112 M42 119 L62 119 M42 126 L58 126" />
      <path d="M196 104 L196 134 M204 104 L204 134" />
      <path d="M74 114 L176 114 M74 123 L154 123" strokeDasharray="3 4" />
      {/* Bookmark ribbon draping from middle book */}
      <path d="M160 134 L160 172 L166 165 L172 172 L172 134" />
      {/* Top slim lecture-notes volume */}
      <path d="M34 78 L184 78 C190 78, 194 83, 194 91 C194 99, 190 104, 184 104 L34 104 Z" />
      <path d="M48 78 L48 104 M168 78 L168 104" />
      <path d="M172 86 L190 86 M172 92 L191 92 M172 98 L189 98" />
      {/* Light cross-hatching along book shadows */}
      <path d="M48 134 L54 140 M58 134 L64 140 M68 134 L74 140 M78 134 L84 140 M88 134 L94 140" />
      {/* Reading glasses resting on top */}
      <circle cx="84" cy="56" r="17" />
      <circle cx="134" cy="56" r="17" />
      <path d="M101 55 C106 50, 112 50, 117 55" />
      <path d="M67 54 L46 34 C43 31, 46 27, 51 29" />
      <path d="M151 54 L174 34 C178 31, 183 33, 182 38" />
      <path d="M75 49 L81 44 M125 49 L131 44" />
    </>
  ),

  /* Stepped career milestone staircase & rising dotted progression curve */
  roadmap: (
    <>
      {/* Stepped academic-to-career milestones */}
      <path d="M22 154 L76 154 L76 124 L132 124 L132 94 L188 94 L188 64 L232 64" />
      <path d="M22 162 L232 162" strokeDasharray="3 5" />
      {/* Vertical risers & subtle architectural hatching */}
      <path d="M76 154 L76 162 M132 124 L132 162 M188 94 L188 162" />
      <path d="M84 134 L124 134 M84 143 L112 143" />
      <path d="M140 104 L180 104 M140 113 L168 113" />
      <path d="M196 74 L224 74 M196 83 L218 83" />
      <path d="M76 130 L82 124 M76 140 L92 124 M132 100 L138 94 M132 110 L148 94 M188 70 L194 64 M188 80 L204 64" />
      {/* Rising organic trajectory curve arching above the steps */}
      <path
        d="M32 138 C64 132, 82 100, 114 90 C148 80, 162 46, 212 34"
        strokeDasharray="4 4"
      />
      {/* Waypoint nodes & completion checkmarks */}
      <circle cx="48" cy="134" r="5" />
      <circle cx="104" cy="96" r="6" />
      <path d="M101 96 L103.5 98.5 L108 93" />
      <circle cx="160" cy="64" r="6" />
      <path d="M157 64 L159.5 66.5 L164 61" />
      {/* Goal flag at peak */}
      <path d="M212 64 L212 24 L236 32 L212 40" />
      <circle cx="212" cy="24" r="2.5" />
    </>
  ),

  /* Classic study desk clock & pinned weekly checklist pad */
  deskclock: (
    <>
      {/* Study clock outer bezel & feet */}
      <circle cx="88" cy="96" r="46" />
      <circle cx="88" cy="96" r="39" strokeDasharray="2 4" />
      <path d="M56 136 L48 152 M120 136 L128 152" />
      {/* Top crown & twin desk bells */}
      <path d="M88 50 L88 38 M80 38 L96 38" />
      <path d="M50 64 C42 54, 48 40, 62 44 C66 45, 70 49, 72 52" />
      <path d="M126 64 C134 54, 128 40, 114 44 C110 45, 106 49, 104 52" />
      {/* Clock hour ticks & hands */}
      <path d="M88 57 L88 64 M88 128 L88 135 M49 96 L56 96 M120 96 L127 96" />
      <path d="M61 69 L65 73 M111 119 L115 123 M115 69 L111 73 M65 119 L61 123" />
      <path d="M88 96 L88 70 M88 96 L108 106" />
      <circle cx="88" cy="96" r="4" />
      {/* Subtle hatching along lower inner dial */}
      <path d="M62 120 L70 128 M72 126 L80 133 M98 132 L106 125" />
      {/* Weekly checklist pad standing beside the clock */}
      <rect x="150" y="42" width="74" height="106" rx="5" />
      <path d="M174 36 L200 36 L200 48 L174 48 Z" />
      <rect x="160" y="62" width="10" height="10" rx="1.5" />
      <path d="M162 67 L165 70 L169 64 M176 67 L212 67" />
      <rect x="160" y="84" width="10" height="10" rx="1.5" />
      <path d="M162 89 L165 92 L169 86 M176 89 L208 89" />
      <rect x="160" y="106" width="10" height="10" rx="1.5" />
      <path d="M176 111 L214 111" />
      <rect x="160" y="128" width="10" height="10" rx="1.5" />
      <path d="M176 133 L202 133" strokeDasharray="3 3" />
    </>
  ),

  /* Scholarly magnifying lens inspecting a skill-gap curriculum matrix */
  magnifying: (
    <>
      {/* Background curriculum / skill comparison matrix */}
      <rect x="26" y="40" width="124" height="104" rx="5" />
      <path d="M26 64 L150 64 M26 90 L150 90 M26 116 L150 116" />
      <path d="M68 40 L68 144 M110 40 L110 144" />
      {/* Tiny skill ticks & gap markers inside matrix */}
      <path d="M40 52 L45 56 L54 47 M82 52 L87 56 L96 47" />
      <path d="M40 78 L45 82 L54 73 M83 78 L95 78" />
      <path d="M42 103 L54 103 M82 104 L87 108 L96 99" />
      <path d="M40 130 L52 130 M82 130 L94 130" strokeDasharray="2 3" />
      {/* Magnifying glass overlapping right side of matrix */}
      <circle cx="152" cy="84" r="40" />
      <circle cx="152" cy="84" r="33" />
      {/* Highlight reflection arc inside lens */}
      <path d="M132 66 C138 59, 148 56, 158 57" />
      {/* Magnified skill node & check inside lens */}
      <circle cx="150" cy="84" r="12" strokeDasharray="3 3" />
      <path d="M144 84 L148.5 88.5 L157 79" />
      {/* Angled handle with editorial cross-hatching */}
      <path d="M179 114 L218 153 C222 157, 221 163, 217 167 C213 171, 207 170, 203 166 L168 125" />
      <path d="M180 124 L188 120 M187 132 L195 128 M194 140 L202 136 M201 148 L209 144" />
    </>
  ),
};

export function BackgroundSketch({
  variant,
  placement = "bottom-right",
  className = "",
}: {
  variant: SketchVariant;
  placement?: SketchPlacement;
  className?: string;
}) {
  return (
    <svg
      className={`bg-sketch bg-sketch--${variant} bg-sketch--${placement} ${className}`.trim()}
      viewBox={viewBoxes[variant]}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {sketches[variant]}
    </svg>
  );
}
