import {
  ACADEMIC_YEARS,
  DEPARTMENTS,
  PROGRAM_OUTCOMES,
  SDGS,
  EVALUATION_EVENTS
} from "./data.js";

const HOD_SESSION_KEY = "internship_hod_dept_v1";

const HOD_PASSWORDS = {
  "Computer Science and Engineering": "CSE@2026",
  "Mechanical Engineering": "MECH@2026",
  "Electrical Engineering": "ELEC@2026",
  "Civil Engineering": "CIVIL@2026",
  "Aeronautical Engineering": "AERO@2026",
  "Computer Science and Engineering (IOTCSBT)": "IOT@2026",
  "Artificial Intelligence and Data Science": "AIDS@2026",
  "Food Technology": "FOOD@2026",
  "Robotics and Artificial Intelligence": "RAI@2026",
  "Electronics and Telecommunication Engineering": "ENTC@2026"
};

let internshipsCache = [];
let activeDepartment = "";

// DOM Elements
const loginSectionEl = document.getElementById("loginSection");
const loginFormEl = document.getElementById("loginForm");
const loginDepartmentEl = document.getElementById("loginDepartment");
const hodPasswordEl = document.getElementById("hodPassword");
const loginErrorEl = document.getElementById("loginError");
const dashboardContentEl = document.getElementById("dashboardContent");
const hodHeaderActionsEl = document.getElementById("hodHeaderActions");
const hodDepartmentBannerEl = document.getElementById("hodDepartmentBanner");

const hodFilterYearEl = document.getElementById("hodFilterYear");
const hodFilterSemesterEl = document.getElementById("hodFilterSemester");
const hodLockedDepartmentEl = document.getElementById("hodLockedDepartment");

const kpiGridEl = document.getElementById("kpiGrid");
const internshipsTableWrapperEl = document.getElementById("internshipsTableWrapper");
const poAttainmentWrapperEl = document.getElementById("poAttainmentWrapper");
const sdgAnalysisWrapperEl = document.getElementById("sdgAnalysisWrapper");

function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

async function fetchInternshipsAndRender() {
  try {
    const res = await fetch("/api/internships", { cache: "no-store" });
    if (!res.ok) throw new Error("Failed to fetch internships");
    const list = await res.json();
    internshipsCache = Array.isArray(list) ? list : [];
  } catch {
    internshipsCache = [];
  }
  renderDashboard();
}

function populateSelects() {
  DEPARTMENTS.forEach((dept) => {
    const opt = document.createElement("option");
    opt.value = dept;
    opt.textContent = dept;
    loginDepartmentEl.appendChild(opt);
  });

  ACADEMIC_YEARS.forEach((yr) => {
    const opt = document.createElement("option");
    opt.value = yr;
    opt.textContent = yr;
    hodFilterYearEl.appendChild(opt);
  });
}

function getFilteredInternships() {
  const yr = hodFilterYearEl.value;
  const sem = hodFilterSemesterEl.value;

  return internshipsCache.filter((item) => {
    if (item.department !== activeDepartment) return false;
    if (yr && item.academicYear !== yr) return false;
    if (sem && item.semester !== sem) return false;
    return true;
  });
}

function computePOAttainment(records) {
  const evaluated = records.filter((r) => Boolean(r.marksEvaluation));

  return PROGRAM_OUTCOMES.map((po) => {
    let mappedCount = 0;
    let targetAchievedCount = 0;

    evaluated.forEach((rec) => {
      const scoresMap = rec.marksEvaluation?.scores || {};
      let poRaw = 0;
      let poMax = 0;

      EVALUATION_EVENTS.forEach((ev) => {
        const criteria = rec.rubrics?.[ev.key] || [];
        criteria.forEach((crit) => {
          if (crit.mappedOutcomes?.includes(po.id)) {
            const score = Number(scoresMap[ev.key]?.[crit.id] || 0);
            if (score > 0) {
              poRaw += score;
              poMax += 5;
            }
          }
        });
      });

      if (poMax > 0) {
        mappedCount += 1;
        const pctScore = (poRaw / poMax) * 100;
        if (pctScore >= 80) {
          targetAchievedCount += 1;
        }
      }
    });

    if (mappedCount === 0) {
      return {
        po,
        mappedCount: 0,
        targetAchievedCount: 0,
        pctStudents: null,
        level: null
      };
    }

    const pctStudents = (targetAchievedCount / mappedCount) * 100;
    let level = 0;
    if (pctStudents >= 80) level = 3;
    else if (pctStudents >= 70) level = 2;
    else if (pctStudents >= 60) level = 1;

    return {
      po,
      mappedCount,
      targetAchievedCount,
      pctStudents,
      level
    };
  });
}

function renderKPIs(records, poAttainment) {
  const total = records.length;
  const evaluated = records.filter((r) => Boolean(r.marksEvaluation)).length;
  const cepCount = records.filter((r) => r.complexEngineeringProblem?.solved === "Yes").length;

  const attainedLevels = poAttainment.filter((p) => p.level !== null).map((p) => p.level);
  const avgLevel =
    attainedLevels.length > 0
      ? (attainedLevels.reduce((s, l) => s + l, 0) / attainedLevels.length).toFixed(2)
      : "N/A";

  kpiGridEl.innerHTML = `
    <div class="kpi-card">
      <small>Department Internships</small>
      <div class="kpi-val">${total}</div>
    </div>
    <div class="kpi-card">
      <small>Marks Evaluated</small>
      <div class="kpi-val">${evaluated} / ${total}</div>
    </div>
    <div class="kpi-card">
      <small>Complex Engg. Problems</small>
      <div class="kpi-val">${cepCount}</div>
    </div>
    <div class="kpi-card">
      <small>Avg. PO Attainment Level</small>
      <div class="kpi-val">${avgLevel}</div>
    </div>
  `;
}

function renderInternshipsTable(records) {
  if (records.length === 0) {
    internshipsTableWrapperEl.innerHTML = `
      <div class="empty-state">No internship records found for ${escapeHtml(activeDepartment)} with the selected filters.</div>
    `;
    return;
  }

  const rowsHtml = records
    .map((rec) => {
      const hasMarks = Boolean(rec.marksEvaluation);
      const marksBadge = hasMarks
        ? `<span class="status-badge status-ok">${rec.marksEvaluation.grandTotalMarks.toFixed(2)} / 100</span>`
        : `<span class="status-badge status-warn">Pending Marks</span>`;

      const placement = rec.marksEvaluation?.placementConversion;
      const placementLine = placement
        ? `<br/><span class="muted">Placement: ${escapeHtml(placement.converted)}${
            placement.converted === "Yes" && placement.ctc ? ` (${escapeHtml(placement.ctc)})` : ""
          }</span>`
        : "";

      const sdgText =
        rec.complexEngineeringProblem?.solved === "Yes"
          ? `${rec.complexEngineeringProblem.sdgsMapped?.length || 0} SDG(s)`
          : "No CEP";

      const mappedOutcomes = [
        ...(rec.outcomesMapped?.pos || []),
        ...(rec.outcomesMapped?.psos || [])
      ].join(", ");

      return `
        <tr>
          <td>
            <strong>${escapeHtml(rec.student?.name)}</strong><br/>
            <span class="muted">${escapeHtml(rec.student?.email)}</span>
          </td>
          <td>${escapeHtml(rec.academicYear)}<br/><span class="muted">${escapeHtml(rec.semester)} Sem</span></td>
          <td>
            ${escapeHtml(rec.collegeGuide?.name)}<br/>
            <span class="muted">${escapeHtml(rec.industry?.name)}</span>
          </td>
          <td>${sdgText}</td>
          <td style="max-width: 220px;"><span class="muted">${escapeHtml(mappedOutcomes || "—")}</span></td>
          <td>${marksBadge}${placementLine}</td>
        </tr>
      `;
    })
    .join("");

  internshipsTableWrapperEl.innerHTML = `
    <table class="coverage-table">
      <thead>
        <tr>
          <th>Student</th>
          <th>Session</th>
          <th>Guide &amp; Industry</th>
          <th>CEP / SDGs</th>
          <th>Mapped POs / PSOs</th>
          <th>Marks &amp; Placement</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
  `;
}

function renderPOAttainmentTable(poAttainment) {
  const rowsHtml = poAttainment
    .map((row) => {
      if (row.level === null) {
        return `
          <tr>
            <td><strong>${escapeHtml(row.po.id)}</strong>: ${escapeHtml(row.po.title)}</td>
            <td>0</td>
            <td>—</td>
            <td>—</td>
            <td><span class="level-pill level-na">N/A</span></td>
          </tr>
        `;
      }

      return `
        <tr>
          <td><strong>${escapeHtml(row.po.id)}</strong>: ${escapeHtml(row.po.title)}</td>
          <td>${row.mappedCount}</td>
          <td>${row.targetAchievedCount} / ${row.mappedCount}</td>
          <td>${row.pctStudents.toFixed(1)}%</td>
          <td><span class="level-pill level-${row.level}">Level ${row.level}</span></td>
        </tr>
      `;
    })
    .join("");

  poAttainmentWrapperEl.innerHTML = `
    <table class="coverage-table">
      <thead>
        <tr>
          <th>Program Outcome</th>
          <th>Evaluated Internships Mapped</th>
          <th>Students Scoring &ge; 80%</th>
          <th>% Students Achieving Target</th>
          <th>Attainment Level (1–3)</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
  `;
}

function renderSDGAnalysis(records) {
  const total = records.length;
  const counts = {};
  SDGS.forEach((s) => (counts[s] = 0));

  records.forEach((rec) => {
    if (rec.complexEngineeringProblem?.solved === "Yes") {
      (rec.complexEngineeringProblem.sdgsMapped || []).forEach((sdg) => {
        if (sdg in counts) counts[sdg] += 1;
      });
    }
  });

  const rowsHtml = SDGS.map((sdg) => {
    const count = counts[sdg];
    const pct = total > 0 ? ((count / total) * 100).toFixed(1) : "0.0";
    return `
      <tr>
        <td>${escapeHtml(sdg)}</td>
        <td><strong>${count}</strong></td>
        <td>${pct}%</td>
        <td style="min-width: 160px;">
          <div class="bar-track">
            <div class="bar-fill" style="width: ${pct}%;"></div>
          </div>
        </td>
      </tr>
    `;
  }).join("");

  sdgAnalysisWrapperEl.innerHTML = `
    <table class="coverage-table">
      <thead>
        <tr>
          <th>Sustainable Development Goal (SDG)</th>
          <th>Internships Mapped</th>
          <th>% of Department Internships</th>
          <th>Distribution</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
  `;
}

function renderDashboard() {
  const records = getFilteredInternships();
  const poAttainment = computePOAttainment(records);
  renderKPIs(records, poAttainment);
  renderInternshipsTable(records);
  renderPOAttainmentTable(poAttainment);
  renderSDGAnalysis(records);
}

// ==================== AUTHENTICATION ====================
function unlockDashboard(dept) {
  activeDepartment = dept;
  sessionStorage.setItem(HOD_SESSION_KEY, dept);
  hodDepartmentBannerEl.textContent = `Department: ${dept}`;
  hodDepartmentBannerEl.classList.remove("hidden");
  hodLockedDepartmentEl.value = dept;

  loginSectionEl.classList.add("hidden");
  dashboardContentEl.classList.remove("hidden");
  hodHeaderActionsEl.classList.remove("hidden");
  fetchInternshipsAndRender();
}

loginFormEl.addEventListener("submit", (e) => {
  e.preventDefault();
  const dept = loginDepartmentEl.value;
  const pass = hodPasswordEl.value.trim();

  if (!dept) {
    loginErrorEl.textContent = "Please select a department.";
    return;
  }

  if (HOD_PASSWORDS[dept] && pass === HOD_PASSWORDS[dept]) {
    loginErrorEl.textContent = "";
    unlockDashboard(dept);
  } else {
    loginErrorEl.textContent = "Invalid password for the selected department.";
  }
});

document.getElementById("btnRefreshData").addEventListener("click", fetchInternshipsAndRender);
document.getElementById("btnPrintDashboard").addEventListener("click", () => window.print());

[hodFilterYearEl, hodFilterSemesterEl].forEach((el) => {
  el.addEventListener("change", renderDashboard);
});

window.addEventListener("focus", () => {
  if (activeDepartment) {
    fetchInternshipsAndRender();
  }
});

// Initialize
populateSelects();
const savedDept = sessionStorage.getItem(HOD_SESSION_KEY);
if (savedDept && HOD_PASSWORDS[savedDept]) {
  unlockDashboard(savedDept);
}
