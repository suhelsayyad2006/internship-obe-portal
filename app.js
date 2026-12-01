import {
  ACADEMIC_YEARS,
  DEPARTMENTS,
  PROGRAM_OUTCOMES,
  DEPARTMENT_PSOS,
  SDGS,
  EVALUATION_EVENTS,
  SCALE_LEVELS
} from "./data.js";

const DRAFT_STORAGE_KEY = "internship_obe_portal_draft_v2";
const CREATED_INTERNSHIPS_KEY = "internship_obe_created_list_v1";

function createId(prefix = "id") {
  return crypto.randomUUID ? crypto.randomUUID() : `${prefix}_${Date.now()}_${Math.random()}`;
}

function createDefaultCriterion(index = 1) {
  return {
    id: createId("crit"),
    title: `Criterion ${index}`,
    mappedOutcomes: [],
    indicators: {
      1: SCALE_LEVELS[0].placeholder,
      2: SCALE_LEVELS[1].placeholder,
      3: SCALE_LEVELS[2].placeholder,
      4: SCALE_LEVELS[3].placeholder,
      5: SCALE_LEVELS[4].placeholder
    }
  };
}

function getInitialDraftState() {
  return {
    academicYear: "",
    department: "",
    semester: "",
    studentName: "",
    studentEmail: "",
    studentMobile: "",
    guideName: "",
    guideEmail: "",
    guideMobile: "",
    industryName: "",
    mentorName: "",
    mentorEmail: "",
    mentorMobile: "",
    complexProblemSolved: "",
    problemStatement: "",
    selectedSdgs: [],
    selectedPOs: [],
    selectedPSOs: [],
    rubrics: {
      industry: [createDefaultCriterion(1)],
      progress: [createDefaultCriterion(1)],
      final: [createDefaultCriterion(1)]
    }
  };
}

let state = getInitialDraftState();
let lastCreatedId = null;

// DOM References - Create Form
const form = document.getElementById("internshipForm");
const academicYearEl = document.getElementById("academicYear");
const departmentEl = document.getElementById("department");
const cepDetailsContainer = document.getElementById("cepDetailsContainer");
const sdgGridEl = document.getElementById("sdgGrid");
const poListEl = document.getElementById("poList");
const psoListEl = document.getElementById("psoList");
const poSelectedCountEl = document.getElementById("poSelectedCount");
const psoSelectedCountEl = document.getElementById("psoSelectedCount");
const coverageMatrixWrapperEl = document.getElementById("coverageMatrixWrapper");
const coverageOverallBadgeEl = document.getElementById("coverageOverallBadge");
const rubricEventsContainerEl = document.getElementById("rubricEventsContainer");
const validationSummaryEl = document.getElementById("validationSummary");
const submissionResultEl = document.getElementById("submissionResult");
const submissionSummaryBodyEl = document.getElementById("submissionSummaryBody");
const linkGoToMarksEl = document.getElementById("linkGoToMarks");

function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function getAllSelectedOutcomes() {
  return [...state.selectedPOs, ...state.selectedPSOs];
}

// ==================== STORAGE HELPERS ====================
function saveDraft() {
  try {
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function loadDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      state = { ...getInitialDraftState(), ...parsed };
      if (!state.rubrics) {
        state.rubrics = getInitialDraftState().rubrics;
      }
    }
  } catch {
    // Ignore malformed draft
  }
}

let createdInternshipsCache = [];

function getCreatedInternships() {
  return createdInternshipsCache;
}

async function fetchCreatedInternships() {
  try {
    const res = await fetch("/api/internships", { cache: "no-store" });
    if (!res.ok) throw new Error("Failed to load internships");
    const list = await res.json();
    createdInternshipsCache = Array.isArray(list) ? list : [];
  } catch {
    createdInternshipsCache = [];
  }
  updateSavedInternshipsCount();
}

async function apiCreateInternship(record) {
  const res = await fetch("/api/internships", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(record)
  });
  if (!res.ok) throw new Error("Failed to save internship to server");
  const saved = await res.json();
  createdInternshipsCache.push(saved);
  return saved;
}

// ==================== POPULATE DROPDOWNS ====================
function populateSelects() {
  ACADEMIC_YEARS.forEach((yr) => {
    const opt = document.createElement("option");
    opt.value = yr;
    opt.textContent = yr;
    academicYearEl.appendChild(opt);
  });

  DEPARTMENTS.forEach((dept) => {
    const opt = document.createElement("option");
    opt.value = dept;
    opt.textContent = dept;
    departmentEl.appendChild(opt);
  });
}

// ==================== VIEW 1: CREATE INTERNSHIP & RUBRICS ====================
function renderSdgs() {
  sdgGridEl.innerHTML = SDGS.map((sdg) => {
    const checked = state.selectedSdgs.includes(sdg) ? "checked" : "";
    return `
      <label class="check-card">
        <input type="checkbox" name="sdgItem" value="${escapeHtml(sdg)}" ${checked} />
        <span>${escapeHtml(sdg)}</span>
      </label>
    `;
  }).join("");
}

function renderPOs() {
  poListEl.innerHTML = PROGRAM_OUTCOMES.map((po) => {
    const checked = state.selectedPOs.includes(po.id) ? "checked" : "";
    return `
      <label class="check-card">
        <input type="checkbox" name="poItem" value="${escapeHtml(po.id)}" ${checked} />
        <span>
          <span class="outcome-item-title">${escapeHtml(po.id)}: ${escapeHtml(po.title)}</span>
          <span class="outcome-item-desc">${escapeHtml(po.statement)}</span>
        </span>
      </label>
    `;
  }).join("");
  poSelectedCountEl.textContent = `${state.selectedPOs.length} selected`;
}

function renderPSOs() {
  const dept = state.department;
  if (!dept || !DEPARTMENT_PSOS[dept]) {
    psoListEl.innerHTML = `
      <div class="empty-state">
        Select a <strong>Department</strong> in Section 1 to view and map branch-specific PSOs.
      </div>
    `;
    psoSelectedCountEl.textContent = "0 selected";
    return;
  }

  const psos = DEPARTMENT_PSOS[dept];
  psoListEl.innerHTML = psos
    .map((pso) => {
      const checked = state.selectedPSOs.includes(pso.id) ? "checked" : "";
      return `
        <label class="check-card">
          <input type="checkbox" name="psoItem" value="${escapeHtml(pso.id)}" ${checked} />
          <span>
            <span class="outcome-item-title">${escapeHtml(pso.id)} (${escapeHtml(dept)})</span>
            <span class="outcome-item-desc">${escapeHtml(pso.statement)}</span>
          </span>
        </label>
      `;
    })
    .join("");
  psoSelectedCountEl.textContent = `${state.selectedPSOs.length} selected`;
}

function pruneUnselectedOutcomesFromRubrics() {
  const validSet = new Set(getAllSelectedOutcomes());
  EVALUATION_EVENTS.forEach((ev) => {
    state.rubrics[ev.key].forEach((crit) => {
      crit.mappedOutcomes = crit.mappedOutcomes.filter((o) => validSet.has(o));
    });
  });
}

function computeCoverage() {
  const selected = getAllSelectedOutcomes();
  const matrix = {};
  const missing = [];

  selected.forEach((outcome) => {
    matrix[outcome] = {};
    let coveredSomewhere = false;
    EVALUATION_EVENTS.forEach((ev) => {
      const covered = state.rubrics[ev.key].some((crit) =>
        crit.mappedOutcomes.includes(outcome)
      );
      matrix[outcome][ev.key] = covered;
      if (covered) coveredSomewhere = true;
    });
    matrix[outcome].overall = coveredSomewhere;
    if (!coveredSomewhere) {
      missing.push(outcome);
    }
  });

  return { selected, matrix, missing };
}

function renderCoverageMatrix() {
  const { selected, matrix, missing } = computeCoverage();

  if (selected.length === 0) {
    coverageOverallBadgeEl.className = "status-badge status-warn";
    coverageOverallBadgeEl.textContent = "No PO/PSO selected yet";
    coverageMatrixWrapperEl.innerHTML = `
      <div class="empty-state">Select at least one PO or PSO in Section 4 to track coverage across the evaluation events.</div>
    `;
    return;
  }

  if (missing.length === 0) {
    coverageOverallBadgeEl.className = "status-badge status-ok";
    coverageOverallBadgeEl.textContent = "All Mapped POs/PSOs Covered";
  } else {
    coverageOverallBadgeEl.className = "status-badge status-err";
    coverageOverallBadgeEl.textContent = `${missing.length} Uncovered Outcome${missing.length > 1 ? "s" : ""}`;
  }

  const rowsHtml = selected
    .map((outcome) => {
      const cells = EVALUATION_EVENTS.map((ev) => {
        const ok = matrix[outcome][ev.key];
        return `<td class="${ok ? "cell-ok" : ""}">${ok ? "✓ Mapped" : "—"}</td>`;
      }).join("");
      const overallOk = matrix[outcome].overall;
      const overallCell = `<td class="${overallOk ? "cell-ok" : "cell-miss"}">${overallOk ? "✓ Covered" : "✗ Not Covered"}</td>`;
      return `<tr><td>${escapeHtml(outcome)}</td>${cells}${overallCell}</tr>`;
    })
    .join("");

  coverageMatrixWrapperEl.innerHTML = `
    <table class="coverage-table">
      <thead>
        <tr>
          <th>Mapped Outcome</th>
          ${EVALUATION_EVENTS.map((ev) => `<th>${escapeHtml(ev.label)} (${ev.maxMarks}M)</th>`).join("")}
          <th>Overall Status</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
  `;
}

function renderRubrics() {
  const selectedOutcomes = getAllSelectedOutcomes();

  rubricEventsContainerEl.innerHTML = EVALUATION_EVENTS.map((ev) => {
    const criteria = state.rubrics[ev.key];

    const criteriaHtml = criteria
      .map((crit, idx) => {
        const outcomeChips =
          selectedOutcomes.length === 0
            ? `<span class="hint">Select POs/PSOs in Section 4 first to map them here.</span>`
            : selectedOutcomes
                .map((out) => {
                  const checked = crit.mappedOutcomes.includes(out) ? "checked" : "";
                  return `
                    <label class="chip-check">
                      <input type="checkbox"
                        data-action="toggle-crit-outcome"
                        data-event="${ev.key}"
                        data-crit-id="${crit.id}"
                        value="${escapeHtml(out)}"
                        ${checked} />
                      <span>${escapeHtml(out)}</span>
                    </label>
                  `;
                })
                .join("");

        const scaleBoxes = SCALE_LEVELS.map(
          (lvl) => `
            <div class="scale-box">
              <label>${escapeHtml(lvl.label)}</label>
              <textarea
                data-action="edit-indicator"
                data-event="${ev.key}"
                data-crit-id="${crit.id}"
                data-level="${lvl.score}"
                placeholder="${escapeHtml(lvl.placeholder)}">${escapeHtml(crit.indicators[lvl.score] ?? "")}</textarea>
            </div>
          `
        ).join("");

        return `
          <div class="criterion-card" data-crit-id="${crit.id}">
            <div class="criterion-top">
              <span class="criterion-badge">Criterion ${idx + 1}</span>
              ${
                criteria.length > 1
                  ? `<button type="button" class="btn btn-danger-sm" data-action="remove-criterion" data-event="${ev.key}" data-crit-id="${crit.id}">Remove</button>`
                  : ""
              }
            </div>

            <div class="field">
              <label>Criterion Title / Assessment Parameter <span class="req">*</span></label>
              <input type="text"
                data-action="edit-crit-title"
                data-event="${ev.key}"
                data-crit-id="${crit.id}"
                value="${escapeHtml(crit.title)}"
                placeholder="e.g. Problem Formulation & Technical Depth" />
            </div>

            <div class="field" style="margin-top: 10px;">
              <label>Map to PO / PSO (Multiple allowed) <span class="req">*</span></label>
              <div class="criterion-map-chips">${outcomeChips}</div>
            </div>

            <div class="field" style="margin-top: 12px;">
              <label>Performance Indicators (5-Point Scale) <span class="req">*</span></label>
              <div class="scale-grid">${scaleBoxes}</div>
            </div>
          </div>
        `;
      })
      .join("");

    return `
      <div class="event-block" data-event-block="${ev.key}">
        <div class="event-header">
          <div class="event-title-wrap">
            <h3>${escapeHtml(ev.label)} <span class="marks-pill">${ev.maxMarks} Marks</span></h3>
            <p class="muted">${escapeHtml(ev.description)}</p>
          </div>
          <button type="button" class="btn btn-primary btn-sm" data-action="add-criterion" data-event="${ev.key}">
            + Add Criterion
          </button>
        </div>

        <div class="event-body">
          ${criteriaHtml}
        </div>
      </div>
    `;
  }).join("");
}

function syncBasicInputsToDom() {
  academicYearEl.value = state.academicYear;
  departmentEl.value = state.department;

  const semRadio = form.querySelector(`input[name="semester"][value="${state.semester}"]`);
  if (semRadio) semRadio.checked = true;
  else form.querySelectorAll('input[name="semester"]').forEach((r) => (r.checked = false));

  const cepRadio = form.querySelector(`input[name="complexProblemSolved"][value="${state.complexProblemSolved}"]`);
  if (cepRadio) cepRadio.checked = true;
  else form.querySelectorAll('input[name="complexProblemSolved"]').forEach((r) => (r.checked = false));

  const textFields = [
    "studentName",
    "studentEmail",
    "studentMobile",
    "guideName",
    "guideEmail",
    "guideMobile",
    "industryName",
    "mentorName",
    "mentorEmail",
    "mentorMobile",
    "problemStatement"
  ];
  textFields.forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.value = state[id] ?? "";
  });

  cepDetailsContainer.classList.toggle("hidden", state.complexProblemSolved !== "Yes");
}

function setFieldError(name, message) {
  const errEl = form.querySelector(`[data-error-for="${name}"]`);
  if (errEl) errEl.textContent = message || "";
  const inputEl = document.getElementById(name);
  if (inputEl) inputEl.classList.toggle("invalid", Boolean(message));
}

function clearAllErrors() {
  form.querySelectorAll(".error-msg").forEach((el) => (el.textContent = ""));
  form.querySelectorAll(".invalid").forEach((el) => el.classList.remove("invalid"));
  validationSummaryEl.classList.add("hidden");
  validationSummaryEl.innerHTML = "";
}

function isValidEmail(val) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(val).trim());
}

function isValidMobile(val) {
  const digits = String(val).replace(/\D/g, "");
  return digits.length >= 10 && digits.length <= 13;
}

function validateForm() {
  clearAllErrors();
  const errors = [];

  const requiredText = [
    ["academicYear", "Academic Year is required."],
    ["department", "Department is required."],
    ["semester", "Semester (Odd/Even) is required."],
    ["studentName", "Student Name is required."],
    ["guideName", "College Guide Name is required."],
    ["industryName", "Industry Name is required."],
    ["mentorName", "Industry Mentor Name is required."],
    ["complexProblemSolved", "Please select Yes or No for Complex Engineering Problem Solved."]
  ];

  requiredText.forEach(([key, msg]) => {
    if (!String(state[key] ?? "").trim()) {
      setFieldError(key, msg);
      errors.push(msg);
    }
  });

  const emailFields = [
    ["studentEmail", "Valid Student Email ID is required."],
    ["guideEmail", "Valid Guide Email ID is required."],
    ["mentorEmail", "Valid Industry Mentor Email ID is required."]
  ];
  emailFields.forEach(([key, msg]) => {
    if (!isValidEmail(state[key])) {
      setFieldError(key, msg);
      errors.push(msg);
    }
  });

  const mobileFields = [
    ["studentMobile", "Valid 10-digit Student Mobile is required."],
    ["guideMobile", "Valid 10-digit Guide Mobile is required."],
    ["mentorMobile", "Valid 10-digit Industry Mentor Mobile is required."]
  ];
  mobileFields.forEach(([key, msg]) => {
    if (!isValidMobile(state[key])) {
      setFieldError(key, msg);
      errors.push(msg);
    }
  });

  if (state.complexProblemSolved === "Yes") {
    if (!state.problemStatement.trim()) {
      const msg = "Problem Statement is required when Complex Engineering Problem Solved is Yes.";
      setFieldError("problemStatement", msg);
      errors.push(msg);
    }
    if (state.selectedSdgs.length === 0) {
      const msg = "Please map at least one Sustainability Development Goal (SDG).";
      setFieldError("sdgs", msg);
      errors.push(msg);
    }
  }

  const selectedOutcomes = getAllSelectedOutcomes();
  if (selectedOutcomes.length === 0) {
    const msg = "Please map at least one PO or PSO in Section 4.";
    setFieldError("poPsoMapping", msg);
    errors.push(msg);
  }

  // Validate rubric criteria
  EVALUATION_EVENTS.forEach((ev) => {
    const criteria = state.rubrics[ev.key];
    if (!criteria || criteria.length === 0) {
      errors.push(`${ev.label} must have at least one rubric criterion.`);
      return;
    }
    criteria.forEach((crit, idx) => {
      if (!crit.title.trim()) {
        errors.push(`${ev.label} → Criterion ${idx + 1} requires a title.`);
      }
      if (!crit.mappedOutcomes || crit.mappedOutcomes.length === 0) {
        errors.push(`${ev.label} → Criterion ${idx + 1} must map to at least one PO/PSO.`);
      }
      for (let lvl = 1; lvl <= 5; lvl++) {
        if (!String(crit.indicators[lvl] ?? "").trim()) {
          errors.push(`${ev.label} → Criterion ${idx + 1} is missing Level ${lvl} performance indicator.`);
          break;
        }
      }
    });
  });

  // PO/PSO coverage: every mapped outcome must appear in at least one criterion across all evaluation events
  const { missing } = computeCoverage();
  if (missing.length > 0) {
    missing.forEach((outcome) => {
      errors.push(
        `Mapped outcome "${outcome}" must appear in at least one criterion across the evaluation events.`
      );
    });
    setFieldError(
      "rubrics",
      "Every mapped PO/PSO must appear in at least one criterion across all evaluation events before submission."
    );
  }

  if (errors.length > 0) {
    validationSummaryEl.innerHTML = `
      <strong>Please resolve ${errors.length} validation issue(s) before submitting:</strong>
      <ul>${errors.map((e) => `<li>${escapeHtml(e)}</li>`).join("")}</ul>
    `;
    validationSummaryEl.classList.remove("hidden");
    return false;
  }

  return true;
}

function buildInternshipRecord() {
  return {
    id: createId("intern"),
    createdAt: new Date().toISOString(),
    academicYear: state.academicYear,
    department: state.department,
    semester: state.semester,
    student: {
      name: state.studentName,
      email: state.studentEmail,
      mobile: state.studentMobile
    },
    collegeGuide: {
      name: state.guideName,
      email: state.guideEmail,
      mobile: state.guideMobile
    },
    industry: {
      name: state.industryName,
      mentorName: state.mentorName,
      mentorEmail: state.mentorEmail,
      mentorMobile: state.mentorMobile
    },
    complexEngineeringProblem: {
      solved: state.complexProblemSolved,
      problemStatement: state.complexProblemSolved === "Yes" ? state.problemStatement : null,
      sdgsMapped: state.complexProblemSolved === "Yes" ? [...state.selectedSdgs] : []
    },
    outcomesMapped: {
      pos: [...state.selectedPOs],
      psos: [...state.selectedPSOs]
    },
    rubrics: structuredClone(state.rubrics),
    marksEvaluation: null
  };
}

function downloadJson(payload, filename) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function renderCreationSummary(record) {
  submissionSummaryBodyEl.innerHTML = `
    <div class="summary-grid">
      <div class="summary-kv"><small>Academic Year</small><strong>${escapeHtml(record.academicYear)} (${escapeHtml(record.semester)} Sem)</strong></div>
      <div class="summary-kv"><small>Department</small><strong>${escapeHtml(record.department)}</strong></div>
      <div class="summary-kv"><small>Student</small><strong>${escapeHtml(record.student.name)}</strong><br/><span class="muted">${escapeHtml(record.student.email)} • ${escapeHtml(record.student.mobile)}</span></div>
      <div class="summary-kv"><small>College Guide</small><strong>${escapeHtml(record.collegeGuide.name)}</strong><br/><span class="muted">${escapeHtml(record.collegeGuide.email)} • ${escapeHtml(record.collegeGuide.mobile)}</span></div>
      <div class="summary-kv"><small>Industry &amp; Mentor</small><strong>${escapeHtml(record.industry.name)}</strong><br/><span class="muted">${escapeHtml(record.industry.mentorName)} • ${escapeHtml(record.industry.mentorEmail)}</span></div>
      <div class="summary-kv"><small>Complex Engineering Problem</small><strong>${escapeHtml(record.complexEngineeringProblem.solved)}</strong></div>
    </div>

    ${
      record.complexEngineeringProblem.solved === "Yes"
        ? `<div class="summary-kv" style="margin-bottom:14px;">
             <small>Problem Statement &amp; SDGs</small>
             <p style="margin:4px 0 8px;">${escapeHtml(record.complexEngineeringProblem.problemStatement)}</p>
             <strong>SDGs:</strong> ${record.complexEngineeringProblem.sdgsMapped.map(escapeHtml).join(", ")}
           </div>`
        : ""
    }

    <div class="summary-kv" style="margin-bottom:16px;">
      <small>Mapped Outcomes</small>
      <strong>POs:</strong> ${record.outcomesMapped.pos.map(escapeHtml).join(", ") || "None"}<br/>
      <strong>PSOs:</strong> ${record.outcomesMapped.psos.map(escapeHtml).join(", ") || "None"}
    </div>

    <h3>Defined Evaluation Rubrics</h3>
    ${EVALUATION_EVENTS.map((ev) => {
      const crits = record.rubrics[ev.key] || [];
      return `
        <div class="event-block" style="margin-bottom:14px;">
          <div class="event-header">
            <strong>${escapeHtml(ev.label)} (${ev.maxMarks} Marks)</strong>
            <span>${crits.length} Criteria Defined</span>
          </div>
          <div class="event-body">
            ${crits
              .map(
                (c, i) => `
                <div>
                  <strong>${i + 1}. ${escapeHtml(c.title)}</strong>
                  <span class="muted"> — Mapped: ${c.mappedOutcomes.map(escapeHtml).join(", ")}</span>
                </div>
              `
              )
              .join("")}
          </div>
        </div>
      `;
    }).join("")}
  `;
}

// Create Form Event Listeners
form.addEventListener("input", (e) => {
  const target = e.target;
  if (target.dataset.action === "edit-crit-title") {
    const crit = state.rubrics[target.dataset.event]?.find((c) => c.id === target.dataset.critId);
    if (crit) crit.title = target.value;
    saveDraft();
    return;
  }
  if (target.dataset.action === "edit-indicator") {
    const crit = state.rubrics[target.dataset.event]?.find((c) => c.id === target.dataset.critId);
    if (crit) crit.indicators[target.dataset.level] = target.value;
    saveDraft();
    return;
  }

  if (target.id && target.id in state) {
    state[target.id] = target.value;
    saveDraft();
  }
});

form.addEventListener("change", (e) => {
  const target = e.target;

  if (target.id === "department") {
    state.department = target.value;
    renderPSOs();
    pruneUnselectedOutcomesFromRubrics();
    renderCoverageMatrix();
    renderRubrics();
    saveDraft();
    return;
  }

  if (target.id === "academicYear") {
    state.academicYear = target.value;
    saveDraft();
    return;
  }

  if (target.name === "semester") {
    state.semester = target.value;
    saveDraft();
    return;
  }

  if (target.name === "complexProblemSolved") {
    state.complexProblemSolved = target.value;
    cepDetailsContainer.classList.toggle("hidden", target.value !== "Yes");
    saveDraft();
    return;
  }

  if (target.name === "sdgItem") {
    if (target.checked) {
      if (!state.selectedSdgs.includes(target.value)) state.selectedSdgs.push(target.value);
    } else {
      state.selectedSdgs = state.selectedSdgs.filter((s) => s !== target.value);
    }
    saveDraft();
    return;
  }

  if (target.name === "poItem") {
    if (target.checked) {
      if (!state.selectedPOs.includes(target.value)) state.selectedPOs.push(target.value);
    } else {
      state.selectedPOs = state.selectedPOs.filter((p) => p !== target.value);
    }
    poSelectedCountEl.textContent = `${state.selectedPOs.length} selected`;
    pruneUnselectedOutcomesFromRubrics();
    renderCoverageMatrix();
    renderRubrics();
    saveDraft();
    return;
  }

  if (target.name === "psoItem") {
    if (target.checked) {
      if (!state.selectedPSOs.includes(target.value)) state.selectedPSOs.push(target.value);
    } else {
      state.selectedPSOs = state.selectedPSOs.filter((p) => p !== target.value);
    }
    psoSelectedCountEl.textContent = `${state.selectedPSOs.length} selected`;
    pruneUnselectedOutcomesFromRubrics();
    renderCoverageMatrix();
    renderRubrics();
    saveDraft();
    return;
  }

  if (target.dataset.action === "toggle-crit-outcome") {
    const crit = state.rubrics[target.dataset.event]?.find((c) => c.id === target.dataset.critId);
    if (!crit) return;
    if (target.checked) {
      if (!crit.mappedOutcomes.includes(target.value)) crit.mappedOutcomes.push(target.value);
    } else {
      crit.mappedOutcomes = crit.mappedOutcomes.filter((o) => o !== target.value);
    }
    renderCoverageMatrix();
    saveDraft();
  }
});

rubricEventsContainerEl.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;
  const action = btn.dataset.action;
  const eventKey = btn.dataset.event;

  if (action === "add-criterion") {
    const nextIdx = state.rubrics[eventKey].length + 1;
    state.rubrics[eventKey].push(createDefaultCriterion(nextIdx));
    renderRubrics();
    renderCoverageMatrix();
    saveDraft();
  } else if (action === "remove-criterion") {
    const critId = btn.dataset.critId;
    if (state.rubrics[eventKey].length <= 1) return;
    state.rubrics[eventKey] = state.rubrics[eventKey].filter((c) => c.id !== critId);
    renderRubrics();
    renderCoverageMatrix();
    saveDraft();
  }
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!validateForm()) {
    validationSummaryEl.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  const record = buildInternshipRecord();
  try {
    await apiCreateInternship(record);
    lastCreatedId = record.id;
    linkGoToMarksEl.href = `marks.html?id=${encodeURIComponent(record.id)}`;

    renderCreationSummary(record);
    form.classList.add("hidden");
    submissionResultEl.classList.remove("hidden");
    window.scrollTo({ top: 0, behavior: "smooth" });
  } catch (err) {
    alert("Error saving internship: " + err.message);
  }
});

document.getElementById("btnPrintSummary").addEventListener("click", () => window.print());

document.getElementById("btnCreateAnother").addEventListener("click", () => {
  state = getInitialDraftState();
  saveDraft();
  clearAllErrors();
  syncBasicInputsToDom();
  renderSdgs();
  renderPOs();
  renderPSOs();
  renderCoverageMatrix();
  renderRubrics();
  submissionResultEl.classList.add("hidden");
  form.classList.remove("hidden");
});

// ==================== GLOBAL HEADER ACTIONS ====================
document.getElementById("btnResetForm").addEventListener("click", () => {
  localStorage.removeItem(DRAFT_STORAGE_KEY);
  state = getInitialDraftState();
  clearAllErrors();
  syncBasicInputsToDom();
  renderSdgs();
  renderPOs();
  renderPSOs();
  renderCoverageMatrix();
  renderRubrics();
  submissionResultEl.classList.add("hidden");
  form.classList.remove("hidden");
});

document.getElementById("btnLoadSample").addEventListener("click", () => {
  submissionResultEl.classList.add("hidden");
  form.classList.remove("hidden");

  state = {
    ...getInitialDraftState(),
    academicYear: "2026-27",
    department: "Computer Science and Engineering",
    semester: "Even",
    studentName: "Aarav Deshmukh",
    studentEmail: "aarav.deshmukh@college.edu",
    studentMobile: "9876543210",
    guideName: "Dr. Sneha Kulkarni",
    guideEmail: "sneha.kulkarni@college.edu",
    guideMobile: "9822011223",
    industryName: "CloudPulse Systems Pvt. Ltd.",
    mentorName: "Vikram Joshi",
    mentorEmail: "vikram.joshi@cloudpulse.io",
    mentorMobile: "9765432109",
    complexProblemSolved: "Yes",
    problemStatement:
      "Design and deploy a low-latency edge anomaly detection pipeline for industrial IoT sensor telemetry to reduce unplanned downtime and energy waste.",
    selectedSdgs: [
      "SDG 9: Industry, Innovation and Infrastructure",
      "SDG 12: Responsible Consumption and Production"
    ],
    selectedPOs: ["PO 1", "PO 3", "PO 5"],
    selectedPSOs: ["PSO 1", "PSO 2"],
    rubrics: {
      industry: [
        {
          ...createDefaultCriterion(1),
          title: "Technical Execution & Modern Tool Usage",
          mappedOutcomes: ["PO 1", "PO 5", "PSO 1"]
        }
      ],
      progress: [
        {
          ...createDefaultCriterion(1),
          title: "Architecture & Engineering Design",
          mappedOutcomes: ["PO 3", "PSO 2"]
        }
      ],
      final: [
        {
          ...createDefaultCriterion(1),
          title: "Final Solution Quality & Industry Readiness",
          mappedOutcomes: ["PO 1", "PO 3", "PO 5", "PSO 1", "PSO 2"]
        }
      ]
    }
  };
  clearAllErrors();
  syncBasicInputsToDom();
  renderSdgs();
  renderPOs();
  renderPSOs();
  renderCoverageMatrix();
  renderRubrics();
  saveDraft();
});

// ==================== INITIALIZE ====================
populateSelects();
loadDraft();
syncBasicInputsToDom();
renderSdgs();
renderPOs();
renderPSOs();
renderCoverageMatrix();
renderRubrics();
fetchCreatedInternships();
