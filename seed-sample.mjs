import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { EVALUATION_EVENTS, SCALE_LEVELS, SDGS } from "./data.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "internships.json");

const FIRST_NAMES = [
  "Aarav", "Vivaan", "Aditya", "Vihaan", "Arjun", "Sai", "Reyansh", "Ayaan", "Krishna", "Ishaan",
  "Ananya", "Diya", "Saanvi", "Aadhya", "Kiara", "Pari", "Myra", "Riya", "Navya", "Prisha"
];
const LAST_NAMES = [
  "Deshmukh", "Kulkarni", "Patil", "Joshi", "Sharma", "Verma", "Nair", "Mehta", "Gupta", "Reddy"
];
const GUIDES = [
  { name: "Dr. Sneha Kulkarni", email: "sneha.kulkarni@adcet.in", mobile: "9822011223" },
  { name: "Prof. Rajesh Patil", email: "rajesh.patil@adcet.in", mobile: "9822044556" },
  { name: "Dr. Amit Deshpande", email: "amit.deshpande@adcet.in", mobile: "9822077889" },
  { name: "Prof. Pooja Joshi", email: "pooja.joshi@adcet.in", mobile: "9822099001" },
  { name: "Dr. Vikram Shinde", email: "vikram.shinde@adcet.in", mobile: "9822033445" }
];
const INDUSTRIES = [
  "CloudPulse Systems Pvt. Ltd.",
  "Infosys BPM & Engineering",
  "Persistent Systems Ltd.",
  "Tata Consultancy Services",
  "Wipro Digital Labs",
  "Cognizant Tech Solutions",
  "Zensar Technologies",
  "KPIT Technologies",
  "Cybage Software Pvt. Ltd.",
  "Tech Mahindra Innovations"
];
const PROBLEM_STATEMENTS = [
  "Design and deploy a low-latency edge anomaly detection pipeline for industrial IoT sensor telemetry.",
  "Develop an AI-assisted automated code review and vulnerability scanning microservice for CI/CD pipelines.",
  "Build a smart campus energy optimization dashboard using time-series forecasting and MQTT telemetry.",
  "Create a multilingual healthcare triage chatbot with RAG-based medical knowledge retrieval.",
  "Implement a blockchain-backed supply chain provenance tracker for agricultural cold-chain logistics.",
  "Architect a real-time fraud detection engine for UPI micro-transactions using streaming Kafka pipelines.",
  "Develop an automated traffic density estimation and adaptive signal control prototype using computer vision."
];

const ALL_POS = Array.from({ length: 11 }, (_, i) => `PO ${i + 1}`);

function pick(arr, idx) {
  return arr[idx % arr.length];
}

function buildRecord(index) {
  const num = index + 1;
  const first = FIRST_NAMES[index % FIRST_NAMES.length];
  const last = LAST_NAMES[Math.floor(index / FIRST_NAMES.length) % LAST_NAMES.length];
  const studentName = `${first} ${last} (${String(num).padStart(3, "0")})`;
  const emailSlug = `${first.toLowerCase()}.${last.toLowerCase()}.${num}`;
  const guide = pick(GUIDES, index);
  const industryName = pick(INDUSTRIES, index);
  const cepSolved = index % 5 !== 4 ? "Yes" : "No";

  // Select 4 to 6 POs + 1 or 2 PSOs deterministically
  const selectedPOs = [];
  for (let k = 0; k < 5; k++) {
    const po = ALL_POS[(index + k * 2) % ALL_POS.length];
    if (!selectedPOs.includes(po)) selectedPOs.push(po);
  }
  const selectedPSOs = index % 3 === 0 ? ["PSO 1"] : ["PSO 1", "PSO 2"];

  const sdgsMapped =
    cepSolved === "Yes"
      ? [
          SDGS[(index % 6) + 2],
          SDGS[((index + 3) % 8) + 6]
        ].filter((v, i, a) => a.indexOf(v) === i)
      : [];

  const makeIndicators = () => ({
    1: SCALE_LEVELS[0].placeholder,
    2: SCALE_LEVELS[1].placeholder,
    3: SCALE_LEVELS[2].placeholder,
    4: SCALE_LEVELS[3].placeholder,
    5: SCALE_LEVELS[4].placeholder
  });

  const c1Id = `crit_ind_${num}_1`;
  const c2Id = `crit_prg_${num}_1`;
  const c3Id = `crit_fin_${num}_1`;

  const rubrics = {
    industry: [
      {
        id: c1Id,
        title: "Industry Execution, Tooling & Professional Ethics",
        mappedOutcomes: [selectedPOs[0], selectedPOs[1], selectedPSOs[0]],
        indicators: makeIndicators()
      }
    ],
    progress: [
      {
        id: c2Id,
        title: "Problem Analysis, Architecture & Mid-Term Progress",
        mappedOutcomes: [selectedPOs[2], selectedPOs[3], ...(selectedPSOs[1] ? [selectedPSOs[1]] : [])],
        indicators: makeIndicators()
      }
    ],
    final: [
      {
        id: c3Id,
        title: "Final Solution Quality, Communication & Life-Long Learning",
        mappedOutcomes: [selectedPOs[4] || selectedPOs[0], ...selectedPOs.slice(0, 2), ...selectedPSOs],
        indicators: makeIndicators()
      }
    ]
  };

  // Evaluate 90 out of 100 records with varied scores (1-5, skewed 3-5 for realistic attainment levels)
  let marksEvaluation = null;
  if (index < 90) {
    const scorePattern = [5, 4, 4, 5, 3, 4, 5, 4, 3, 4];
    const s1 = scorePattern[(index + 0) % scorePattern.length];
    const s2 = scorePattern[(index + 3) % scorePattern.length];
    const s3 = scorePattern[(index + 6) % scorePattern.length];

    const scores = {
      industry: { [c1Id]: s1 },
      progress: { [c2Id]: s2 },
      final: { [c3Id]: s3 }
    };

    const eventResults = [
      {
        event: EVALUATION_EVENTS[0].label,
        maxMarks: 20,
        rubricPointsObtained: s1,
        rubricPointsMax: 5,
        convertedMarks: Number(((s1 / 5) * 20).toFixed(2))
      },
      {
        event: EVALUATION_EVENTS[1].label,
        maxMarks: 30,
        rubricPointsObtained: s2,
        rubricPointsMax: 5,
        convertedMarks: Number(((s2 / 5) * 30).toFixed(2))
      },
      {
        event: EVALUATION_EVENTS[2].label,
        maxMarks: 50,
        rubricPointsObtained: s3,
        rubricPointsMax: 5,
        convertedMarks: Number(((s3 / 5) * 50).toFixed(2))
      }
    ];

    const grandTotalMarks = Number(
      eventResults.reduce((sum, e) => sum + e.convertedMarks, 0).toFixed(2)
    );

    marksEvaluation = {
      evaluatedAt: new Date(Date.now() - index * 3600000).toISOString(),
      scores,
      eventResults,
      grandTotalMarks
    };
  }

  return {
    id: `intern_cse_2026_27_even_${String(num).padStart(3, "0")}`,
    createdAt: new Date(Date.now() - (100 - index) * 7200000).toISOString(),
    academicYear: "2026-27",
    department: "Computer Science and Engineering",
    semester: "Even",
    student: {
      name: studentName,
      email: `${emailSlug}@adcet.in`,
      mobile: `98${String(10000000 + index * 12345).slice(0, 8)}`
    },
    collegeGuide: guide,
    industry: {
      name: industryName,
      mentorName: `Mentor ${LAST_NAMES[(index + 4) % LAST_NAMES.length]}`,
      mentorEmail: `mentor.${num}@industry.com`,
      mentorMobile: `97${String(20000000 + index * 11111).slice(0, 8)}`
    },
    complexEngineeringProblem: {
      solved: cepSolved,
      problemStatement: cepSolved === "Yes" ? pick(PROBLEM_STATEMENTS, index) : null,
      sdgsMapped
    },
    outcomesMapped: {
      pos: selectedPOs,
      psos: selectedPSOs
    },
    rubrics,
    marksEvaluation
  };
}

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const records = Array.from({ length: 100 }, (_, i) => buildRecord(i));
fs.writeFileSync(DATA_FILE, JSON.stringify(records, null, 2), "utf-8");
console.log(`Seeded ${records.length} sample internship records into ${DATA_FILE}`);
