import {
  ACADEMIC_YEARS,
  DEPARTMENTS,
  EVALUATION_EVENTS,
  SCALE_LEVELS
} from "./data.js";

let createdInternshipsCache = [];

const marksState = {
  filterYear: "",
  filterDepartment: "",
  filterSemester: "",
  selectedInternshipId: "",
  scores: {},
  convertedToPlacement: "",
  placementCtc: ""
};

// DOM Elements
const marksEntryForm = document.getElementById("marksEntryForm");
const filterYearEl = document.getElementById("filterYear");
const filterDepartmentEl = document.getElementById("filterDepartment");
const selectInternshipEl = document.getElementById("selectInternship");
const filterStatusHintEl = document.getElementById("filterStatusHint");
const marksWorkspaceEl = document.getElementById("marksWorkspace");
const selectedInternshipOverviewEl = document.getElementById("selectedInternshipOverview");
const marksRubricEventsContainerEl = document.getElementById("marksRubricEventsContainer");
const grandTotalScoreEl = document.getElementById("grandTotalScore");
const ctcFieldContainerEl = document.getElementById("ctcFieldContainer");
const placementCtcEl = document.getElementById("placementCtc");
const marksValidationSummaryEl = document.getElementById("marksValidationSummary");
const marksResultEl = document.getElementById("marksResult");
const marksResultBodyEl = document.getElementById("marksResultBody");

function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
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

async function fetchCreatedInternships() {
  try {
    const res = await fetch("/api/internships", { cache: "no-store" });
    if (!res.ok) throw new Error("Failed to load internships");
    const list = await res.json();
    createdInternshipsCache = Array.isArray(list) ? list : [];
  } catch {
    createdInternshipsCache = [];
  }
}

async function apiSaveMarks(id, marksEvaluation) {
  const res = await fetch(`/api/internships/${encodeURIComponent(id)}/marks`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(marksEvaluation)
  });
  if (!res.ok) throw new Error("Failed to save marks to server");
  const updated = await res.json();
  const idx = createdInternshipsCache.findIndex((r) => r.id === id);
  if (idx !== -1) createdInternshipsCache[idx] = updated;
  return updated;
}

function populateSelects() {
  ACADEMIC_YEARS.forEach((yr) => {
    const opt = document.createElement("option");
    opt.value = yr;
    opt.textContent = yr;
    filterYearEl.appendChild(opt);
  });

  DEPARTMENTS.forEach((dept) => {
    const opt = document.createElement("option");
    opt.value = dept;
    opt.textContent = dept;
    filterDepartmentEl.appendChild(opt);
  });
}

function syncFiltersToDom() {
  filterYearEl.value = marksState.filterYear;
  filterDepartmentEl.value = marksState.filterDepartment;
  const semRadio = marksEntryForm.querySelector(
    `input[name="filterSemester"][value="${marksState.filterSemester}"]`
  );
  if (semRadio) semRadio.checked = true;
  else marksEntryForm.querySelectorAll('input[name="filterSemester"]').forEach((r) => (r.checked = false));
}

function syncPlacementToDom() {
  const radio = marksEntryForm.querySelector(
    `input[name="convertedToPlacement"][value="${marksState.convertedToPlacement}"]`
  );
  if (radio) radio.checked = true;
  else marksEntryForm.querySelectorAll('input[name="convertedToPlacement"]').forEach((r) => (r.checked = false));

  ctcFieldContainerEl.classList.toggle("hidden", marksState.convertedToPlacement !== "Yes");
  placementCtcEl.value = marksState.placementCtc || "";
}

function populateInternshipDropdown() {
  const { filterYear, filterDepartment, filterSemester } = marksState;
  selectInternshipEl.innerHTML = "";

  if (!filterYear || !filterDepartment || !filterSemester) {
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = "-- Select Academic Year, Department & Semester first --";
    selectInternshipEl.appendChild(opt);
    filterStatusHintEl.textContent = "";
    marksWorkspaceEl.classList.add("hidden");
    return;
  }

  const matches = createdInternshipsCache.filter(
    (item) =>
      item.academicYear === filterYear &&
      item.department === filterDepartment &&
      item.semester === filterSemester
  );

  if (matches.length === 0) {
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = "-- No created internships found for this selection --";
    selectInternshipEl.appendChild(opt);
    filterStatusHintEl.textContent =
      "No internships found. Create one on the Internship Entry Form first.";
    marksWorkspaceEl.classList.add("hidden");
    return;
  }

  const defaultOpt = document.createElement("option");
  defaultOpt.value = "";
  defaultOpt.textContent = `-- Select Internship (${matches.length} available) --`;
  selectInternshipEl.appendChild(defaultOpt);

  matches.forEach((item) => {
    const opt = document.createElement("option");
    opt.value = item.id;
    const statusTag = item.marksEvaluation ? " [Marks Saved]" : "";
    opt.textContent = `${item.student.name} — ${item.industry.name} (Guide: ${item.collegeGuide.name})${statusTag}`;
    selectInternshipEl.appendChild(opt);
  });

  filterStatusHintEl.textContent = `${matches.length} internship(s) found.`;

  if (marksState.selectedInternshipId && matches.some((m) => m.id === marksState.selectedInternshipId)) {
    selectInternshipEl.value = marksState.selectedInternshipId;
    onInternshipSelected(marksState.selectedInternshipId);
  } else {
    marksState.selectedInternshipId = "";
    marksWorkspaceEl.classList.add("hidden");
  }
}

function calculateEventMarksFromScores(record, eventKey, maxMarks) {
  const criteria = record.rubrics[eventKey] || [];
  const eventScores = marksState.scores[eventKey] || {};
  const maxRaw = criteria.length * 5;
  let raw = 0;
  let allScored = criteria.length > 0;

  criteria.forEach((c) => {
    const val = Number(eventScores[c.id]);
    if (val >= 1 && val <= 5) {
      raw += val;
    } else {
      allScored = false;
    }
  });

  const converted = maxRaw > 0 ? (raw / maxRaw) * maxMarks : 0;
  return { raw, maxRaw, converted, allScored };
}

function onInternshipSelected(internshipId) {
  marksState.selectedInternshipId = internshipId;
  marksValidationSummaryEl.classList.add("hidden");
  marksResultEl.classList.add("hidden");
  marksEntryForm.classList.remove("hidden");

  if (!internshipId) {
    marksWorkspaceEl.classList.add("hidden");
    return;
  }

  const record = createdInternshipsCache.find((r) => r.id === internshipId);
  if (!record) {
    marksWorkspaceEl.classList.add("hidden");
    return;
  }

  marksState.scores = record.marksEvaluation?.scores
    ? structuredClone(record.marksEvaluation.scores)
    : {};
  marksState.convertedToPlacement = record.marksEvaluation?.placementConversion?.converted || "";
  marksState.placementCtc = record.marksEvaluation?.placementConversion?.ctc || "";

  renderSelectedInternshipOverview(record);
  renderMarksRubrics(record);
  syncPlacementToDom();
  marksWorkspaceEl.classList.remove("hidden");
}

function renderSelectedInternshipOverview(record) {
  selectedInternshipOverviewEl.innerHTML = `
    <div class="summary-grid">
      <div class="summary-kv"><small>Student</small><strong>${escapeHtml(record.student.name)}</strong><br/><span class="muted">${escapeHtml(record.student.email)}</span></div>
      <div class="summary-kv"><small>College Guide</small><strong>${escapeHtml(record.collegeGuide.name)}</strong><br/><span class="muted">${escapeHtml(record.collegeGuide.email)}</span></div>
      <div class="summary-kv"><small>Industry &amp; Mentor</small><strong>${escapeHtml(record.industry.name)}</strong><br/><span class="muted">${escapeHtml(record.industry.mentorName)}</span></div>
      <div class="summary-kv"><small>Mapped POs &amp; PSOs</small><strong>${[...record.outcomesMapped.pos, ...record.outcomesMapped.psos].map(escapeHtml).join(", ")}</strong></div>
    </div>
  `;
}

function renderMarksRubrics(record) {
  let grandTotal = 0;

  marksRubricEventsContainerEl.innerHTML = EVALUATION_EVENTS.map((ev) => {
    const criteria = record.rubrics[ev.key] || [];
    const stats = calculateEventMarksFromScores(record, ev.key, ev.maxMarks);
    grandTotal += stats.converted;

    const criteriaHtml = criteria
      .map((crit, idx) => {
        const currentScore = Number(marksState.scores[ev.key]?.[crit.id] || 0);
        const scaleRadios = SCALE_LEVELS.map((lvl) => {
          const checked = currentScore === lvl.score ? "checked" : "";
          return `
            <label class="score-radio-card">
              <span class="score-radio-top">
                <input type="radio"
                  name="score_${ev.key}_${crit.id}"
                  data-action="select-score"
                  data-event="${ev.key}"
                  data-crit-id="${crit.id}"
                  value="${lvl.score}"
                  ${checked} />
                <span>${escapeHtml(lvl.label)}</span>
              </span>
              <span class="score-radio-desc">${escapeHtml(crit.indicators[lvl.score] || "")}</span>
            </label>
          `;
        }).join("");

        return `
          <div class="criterion-card">
            <div class="criterion-top">
              <span class="criterion-badge">Criterion ${idx + 1}: ${escapeHtml(crit.title)}</span>
              <span class="count-pill">${crit.mappedOutcomes.map(escapeHtml).join(", ")}</span>
            </div>
            <div class="score-radio-grid">${scaleRadios}</div>
          </div>
        `;
      })
      .join("");

    return `
      <div class="event-block">
        <div class="event-header">
          <div class="event-title-wrap">
            <h3>${escapeHtml(ev.label)} <span class="marks-pill">${ev.maxMarks} Marks</span></h3>
            <p class="muted">${escapeHtml(ev.description)}</p>
          </div>
        </div>
        <div class="event-body">
          ${criteriaHtml}
          <div class="conversion-bar">
            <span><strong>Rubric Score Obtained:</strong> ${stats.raw} / ${stats.maxRaw} points</span>
            <span><strong>Converted Marks:</strong> ${stats.converted.toFixed(2)} / ${ev.maxMarks} Marks</span>
          </div>
        </div>
      </div>
    `;
  }).join("");

  grandTotalScoreEl.textContent = `${grandTotal.toFixed(2)} / 100 Marks`;
}

function renderMarksSummary(record) {
  const evalData = record.marksEvaluation;
  const placement = evalData.placementConversion || { converted: "No", ctc: null };
  const placementText =
    placement.converted === "Yes" ? `Yes (CTC: ${placement.ctc})` : "No";

  marksResultBodyEl.innerHTML = `
    <div class="summary-grid">
      <div class="summary-kv"><small>Student</small><strong>${escapeHtml(record.student.name)}</strong></div>
      <div class="summary-kv"><small>Academic Year &amp; Sem</small><strong>${escapeHtml(record.academicYear)} (${escapeHtml(record.semester)})</strong></div>
      <div class="summary-kv"><small>Department</small><strong>${escapeHtml(record.department)}</strong></div>
      <div class="summary-kv"><small>Grand Total</small><strong>${evalData.grandTotalMarks.toFixed(2)} / 100 Marks</strong></div>
      <div class="summary-kv"><small>Converted to Placement</small><strong>${escapeHtml(placementText)}</strong></div>
    </div>

    <table class="coverage-table" style="margin-top: 12px;">
      <thead>
        <tr>
          <th>Evaluation Event</th>
          <th>Rubric Points Obtained</th>
          <th>Max Marks</th>
          <th>Converted Marks</th>
        </tr>
      </thead>
      <tbody>
        ${evalData.eventResults
          .map(
            (ev) => `
          <tr>
            <td>${escapeHtml(ev.event)}</td>
            <td>${ev.rubricPointsObtained} / ${ev.rubricPointsMax}</td>
            <td>${ev.maxMarks}</td>
            <td><strong>${ev.convertedMarks.toFixed(2)}</strong></td>
          </tr>
        `
          )
          .join("")}
      </tbody>
    </table>
  `;
}

// Event Listeners
filterYearEl.addEventListener("change", (e) => {
  marksState.filterYear = e.target.value;
  populateInternshipDropdown();
});

filterDepartmentEl.addEventListener("change", (e) => {
  marksState.filterDepartment = e.target.value;
  populateInternshipDropdown();
});

placementCtcEl.addEventListener("input", (e) => {
  marksState.placementCtc = e.target.value;
});

marksEntryForm.addEventListener("change", (e) => {
  const target = e.target;
  if (target.name === "filterSemester") {
    marksState.filterSemester = target.value;
    populateInternshipDropdown();
    return;
  }

  if (target.id === "selectInternship") {
    onInternshipSelected(target.value);
    return;
  }

  if (target.name === "convertedToPlacement") {
    marksState.convertedToPlacement = target.value;
    ctcFieldContainerEl.classList.toggle("hidden", target.value !== "Yes");
    if (target.value !== "Yes") {
      marksState.placementCtc = "";
      placementCtcEl.value = "";
    }
    return;
  }

  if (target.dataset.action === "select-score") {
    const evKey = target.dataset.event;
    const critId = target.dataset.critId;
    if (!marksState.scores[evKey]) marksState.scores[evKey] = {};
    marksState.scores[evKey][critId] = Number(target.value);

    const record = createdInternshipsCache.find((r) => r.id === marksState.selectedInternshipId);
    if (record) renderMarksRubrics(record);
  }
});

marksEntryForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  marksValidationSummaryEl.classList.add("hidden");

  const record = createdInternshipsCache.find((r) => r.id === marksState.selectedInternshipId);
  if (!record) return;

  const errors = [];
  const eventResults = [];
  let grandTotal = 0;

  EVALUATION_EVENTS.forEach((ev) => {
    const stats = calculateEventMarksFromScores(record, ev.key, ev.maxMarks);
    if (!stats.allScored) {
      errors.push(`Please select a 1–5 score for all criteria in ${ev.label}.`);
    }
    grandTotal += stats.converted;
    eventResults.push({
      event: ev.label,
      maxMarks: ev.maxMarks,
      rubricPointsObtained: stats.raw,
      rubricPointsMax: stats.maxRaw,
      convertedMarks: Number(stats.converted.toFixed(2))
    });
  });

  if (!marksState.convertedToPlacement) {
    errors.push("Please select Yes or No for Internship Converted to Placement.");
  } else if (marksState.convertedToPlacement === "Yes" && !marksState.placementCtc.trim()) {
    errors.push("Please enter CTC when Internship Converted to Placement is Yes.");
  }

  if (errors.length > 0) {
    marksValidationSummaryEl.innerHTML = `
      <strong>Please resolve the following before submitting:</strong>
      <ul>${errors.map((err) => `<li>${escapeHtml(err)}</li>`).join("")}</ul>
    `;
    marksValidationSummaryEl.classList.remove("hidden");
    marksValidationSummaryEl.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }

  const marksEvaluation = {
    evaluatedAt: new Date().toISOString(),
    scores: structuredClone(marksState.scores),
    eventResults,
    grandTotalMarks: Number(grandTotal.toFixed(2)),
    placementConversion: {
      converted: marksState.convertedToPlacement,
      ctc: marksState.convertedToPlacement === "Yes" ? marksState.placementCtc.trim() : null
    }
  };

  try {
    const updatedRecord = await apiSaveMarks(record.id, marksEvaluation);
    renderMarksSummary(updatedRecord);
    marksEntryForm.classList.add("hidden");
    marksResultEl.classList.remove("hidden");
    window.scrollTo({ top: 0, behavior: "smooth" });
  } catch (err) {
    alert("Error saving marks: " + err.message);
  }
});

document.getElementById("btnPrintMarks").addEventListener("click", () => window.print());

document.getElementById("btnEditMarksAgain").addEventListener("click", () => {
  marksResultEl.classList.add("hidden");
  marksEntryForm.classList.remove("hidden");
});

// Initialize
async function init() {
  populateSelects();
  await fetchCreatedInternships();

  const params = new URLSearchParams(window.location.search);
  const preselectedId = params.get("id");
  if (preselectedId) {
    const rec = createdInternshipsCache.find((r) => r.id === preselectedId);
    if (rec) {
      marksState.filterYear = rec.academicYear;
      marksState.filterDepartment = rec.department;
      marksState.filterSemester = rec.semester;
      marksState.selectedInternshipId = rec.id;
      syncFiltersToDom();
    }
  }
  populateInternshipDropdown();
}

init();
