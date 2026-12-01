import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "internships.json");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8"
};

function ensureDataFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, "[]", "utf-8");
  }
}

function readInternships() {
  ensureDataFile();
  try {
    const raw = fs.readFileSync(DATA_FILE, "utf-8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeInternships(list) {
  ensureDataFile();
  const tmpFile = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(list, null, 2), "utf-8");
  fs.renameSync(tmpFile, DATA_FILE);
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  });
  res.end(JSON.stringify(payload));
}

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 5 * 1024 * 1024) {
        reject(new Error("Payload too large"));
      }
    });
    req.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || "/").split("?")[0];
  const method = req.method || "GET";

  if (method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    });
    res.end();
    return;
  }

  // API Routes
  if (urlPath === "/api/internships" && method === "GET") {
    return sendJson(res, 200, readInternships());
  }

  if (urlPath === "/api/internships" && method === "POST") {
    try {
      const record = await readRequestBody(req);
      if (!record || !record.id) {
        return sendJson(res, 400, { error: "Invalid internship record" });
      }
      const list = readInternships();
      list.push(record);
      writeInternships(list);
      return sendJson(res, 201, record);
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  const marksMatch = urlPath.match(/^\/api\/internships\/([^/]+)\/marks$/);
  if (marksMatch && method === "PUT") {
    try {
      const id = decodeURIComponent(marksMatch[1]);
      const marksEvaluation = await readRequestBody(req);
      const list = readInternships();
      const idx = list.findIndex((r) => r.id === id);
      if (idx === -1) return sendJson(res, 404, { error: "Internship not found" });
      list[idx].marksEvaluation = marksEvaluation;
      writeInternships(list);
      return sendJson(res, 200, list[idx]);
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (marksMatch && method === "DELETE") {
    const id = decodeURIComponent(marksMatch[1]);
    const list = readInternships();
    const idx = list.findIndex((r) => r.id === id);
    if (idx === -1) return sendJson(res, 404, { error: "Internship not found" });
    list[idx].marksEvaluation = null;
    writeInternships(list);
    return sendJson(res, 200, list[idx]);
  }

  const recordMatch = urlPath.match(/^\/api\/internships\/([^/]+)$/);
  if (recordMatch && method === "DELETE") {
    const id = decodeURIComponent(recordMatch[1]);
    const list = readInternships();
    const idx = list.findIndex((r) => r.id === id);
    if (idx === -1) return sendJson(res, 404, { error: "Internship not found" });
    list.splice(idx, 1);
    writeInternships(list);
    return sendJson(res, 200, { deleted: id });
  }

  // Static file serving
  const relPath = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
  const filePath = path.resolve(__dirname, relPath);

  if (
    (filePath !== __dirname && !filePath.startsWith(__dirname + path.sep)) ||
    filePath === DATA_DIR ||
    filePath.startsWith(DATA_DIR + path.sep)
  ) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end("Not Found");
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
      "Cache-Control": "no-store"
    });
    res.end(data);
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Internship Portal running at http://localhost:${PORT}`);
});
