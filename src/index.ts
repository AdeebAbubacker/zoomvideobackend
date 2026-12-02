import "dotenv/config";
import express from "express";
import jwt from "jsonwebtoken";

const app = express();
app.use(express.json());

const ZOOM_SDK_KEY = process.env.ZOOM_SDK_KEY;
const ZOOM_SDK_SECRET = process.env.ZOOM_SDK_SECRET;
const PORT = Number(process.env.PORT) || 5050;

app.get("/", (_req, res) => {
  res.json({
    success: true,
    message: "Zoom Video SDK Backend Running",
  });
});

app.post("/api/zoom/token", (req, res) => {
  try {
    const { sessionName, roleType = 0 } = req.body ?? {};

    if (typeof sessionName !== "string" || !sessionName.trim()) {
      return res.status(400).json({
        success: false,
        message: "Session name is required",
      });
    }

    if (roleType !== 0 && roleType !== 1) {
      return res.status(400).json({
        success: false,
        message: "Invalid role type",
      });
    }

    if (!ZOOM_SDK_KEY || !ZOOM_SDK_SECRET) {
      return res.status(500).json({
        success: false,
        message: "Configure your Zoom SDK credentials first",
      });
    }

    const now = Math.floor(Date.now() / 1000);
    const expiresAt = now + 60 * 60 * 2;
    const token = jwt.sign(
      {
        app_key: ZOOM_SDK_KEY,
        tpc: sessionName,
        role_type: roleType,
        version: 1,
        iat: now,
        exp: expiresAt,
        tokenExp: expiresAt,
      },
      ZOOM_SDK_SECRET,
      { algorithm: "HS256" },
    );

    return res.json({
      success: true,
      data: { sdkKey: ZOOM_SDK_KEY, token, sessionName, roleType, expiresAt },
    });
  } catch (error) {
    console.error("Zoom JWT Error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to generate Zoom JWT",
    });
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Zoom backend running on port ${PORT}`);
  console.log(`Health: http://localhost:${PORT}`);
});


/// ------------ Nov 16 comment: The above code is commented out, and the following code is the new implementation for generating Zoom Video SDK tokens. ------------

// import "dotenv/config";
// import express, { Request, Response } from "express";
// import PDFDocument from "pdfkit";
// import fs from "fs";
// import path from "path";
// import { parser } from "stream-json";
// import { streamArray } from "stream-json/streamers/stream-array.js";

// const app = express();
// const PORT = Number(process.env.PORT) || 5050;

// // File configuration
// const JSON_FILE = process.env.JSON_FILE
//   ? path.resolve(process.env.JSON_FILE)
//   : [
//       path.resolve("data/malayalam_host.json"),
//       path.resolve("src/data/malayalam_host.json"),
//       path.resolve(__dirname, "data/malayalam_host.json"),
//       path.resolve(__dirname, "../src/data/malayalam_host.json"),
//     ].find((candidate) => fs.existsSync(candidate)) ??
//     path.resolve("src/data/malayalam_host.json");

// const OUTPUT_DIR = path.resolve("output");
// const OUTPUT_FILE = path.join(OUTPUT_DIR, "malayalam-host-report.pdf");
// const UNICODE_FONT_PATH = process.env.PDF_FONT_PATH ??
//   ["/System/Library/Fonts/Arial Unicode.ttf", "/Library/Fonts/Arial Unicode.ttf"]
//     .find((candidate) => fs.existsSync(candidate));

// type GenerationProgress = {
//   status: "idle" | "running" | "completed" | "error";
//   recordsProcessed: number;
//   bytesRead: number;
//   totalBytes: number;
//   percent: number;
//   error?: string;
// };

// let generationProgress: GenerationProgress = {
//   status: "idle",
//   recordsProcessed: 0,
//   bytesRead: 0,
//   totalBytes: 0,
//   percent: 0,
// };
// let activeGeneration: Promise<void> | null = null;

// // PDF configuration
// const PAGE_MARGIN = 45;
// const CONTENT_WIDTH = 505;

// interface JSONRecord {
//   key: number;
//   value: unknown;
// }

// function ensureOutputDirectory(): void {
//   if (!fs.existsSync(OUTPUT_DIR)) {
//     fs.mkdirSync(OUTPUT_DIR, { recursive: true });
//   }
// }

// function drawPageHeader(doc: PDFKit.PDFDocument): void {
//   doc
//     .font("Helvetica-Bold")
//     .fontSize(14)
//     .fillColor("#1E293B")
//     .text("HOST DETAILS", PAGE_MARGIN, 35, {
//       width: CONTENT_WIDTH,
//     });

//   doc
//     .font("Helvetica")
//     .fontSize(8)
//     .fillColor("#64748B")
//     .text(`Generated: ${new Date().toLocaleString()}`, PAGE_MARGIN, 60);

//   doc
//     .moveTo(PAGE_MARGIN, 78)
//     .lineTo(550, 78)
//     .strokeColor("#CBD5E1")
//     .stroke();

//   doc.y = 95;
// }

// function checkSpace(
//   doc: PDFKit.PDFDocument,
//   requiredHeight: number
// ): void {
//   const bottomLimit = doc.page.height - 55;

//   if (doc.y + requiredHeight > bottomLimit) {
//     doc.addPage();
//   }
// }

// function drawSection(
//   doc: PDFKit.PDFDocument,
//   title: string,
//   level = 0
// ): void {
//   checkSpace(doc, 35);

//   const indent = Math.min(level * 12, 48);

//   doc
//     .font("Helvetica-Bold")
//     .fontSize(level === 0 ? 12 : 10)
//     .fillColor(level === 0 ? "#1D4ED8" : "#334155")
//     .text(title, PAGE_MARGIN + indent, doc.y, {
//       width: CONTENT_WIDTH - indent,
//     });

//   doc.moveDown(0.5);
// }

// function drawRow(
//   doc: PDFKit.PDFDocument,
//   key: string,
//   value: unknown,
//   level = 0
// ): void {
//   const formattedValue = displayValue(value);
//   const indent = Math.min(level * 12, 60);
//   const keyWidth = 145;
//   const valueWidth = CONTENT_WIDTH - keyWidth - indent;

//   doc.font(UNICODE_FONT_PATH ? "ReportUnicode" : "Helvetica").fontSize(9);

//   const valueHeight = doc.heightOfString(formattedValue, {
//     width: valueWidth,
//     lineGap: 2,
//   });

//   const rowHeight = Math.max(valueHeight, 13) + 9;

//   checkSpace(doc, rowHeight);

//   const startY = doc.y;

//   doc
//     .font("Helvetica-Bold")
//     .fontSize(9)
//     .fillColor("#334155")
//     .text(key, PAGE_MARGIN + indent, startY, {
//       width: keyWidth,
//     });

//   doc
//     .font(UNICODE_FONT_PATH ? "ReportUnicode" : "Helvetica")
//     .fontSize(9)
//     .fillColor("#475569")
//     .text(formattedValue, PAGE_MARGIN + indent + keyWidth, startY, {
//       width: valueWidth,
//       lineGap: 2,
//     });

//   doc.y = startY + rowHeight;

//   doc
//     .moveTo(PAGE_MARGIN + indent, doc.y)
//     .lineTo(550, doc.y)
//     .strokeColor("#E2E8F0")
//     .lineWidth(0.4)
//     .stroke();

//   doc.y += 4;
// }

// function decodeFirestoreValue(value: unknown): unknown {
//   if (value === null || typeof value !== "object" || Array.isArray(value)) return value;
//   const item = value as Record<string, unknown>;
//   if ("stringValue" in item) return item.stringValue;
//   if ("integerValue" in item) return item.integerValue;
//   if ("doubleValue" in item) return item.doubleValue;
//   if ("booleanValue" in item) return item.booleanValue;
//   if ("timestampValue" in item) return item.timestampValue;
//   if ("nullValue" in item) return null;
//   if ("arrayValue" in item) {
//     const arrayValue = item.arrayValue as { values?: unknown[] } | undefined;
//     return (arrayValue?.values ?? []).map(decodeFirestoreValue);
//   }
//   if ("mapValue" in item) {
//     const mapValue = item.mapValue as { fields?: Record<string, unknown> } | undefined;
//     return Object.fromEntries(
//       Object.entries(mapValue?.fields ?? {}).map(([key, child]) => [key, decodeFirestoreValue(child)])
//     );
//   }
//   return Object.fromEntries(Object.entries(item).map(([key, child]) => [key, decodeFirestoreValue(child)]));
// }

// function firestoreFields(record: unknown): Record<string, unknown> {
//   const document = (record as { document?: { fields?: Record<string, unknown> } })?.document;
//   return Object.fromEntries(
//     Object.entries(document?.fields ?? {}).map(([key, value]) => [key, decodeFirestoreValue(value)])
//   );
// }

// function nestedObject(value: unknown): Record<string, unknown> {
//   return value !== null && typeof value === "object" && !Array.isArray(value)
//     ? value as Record<string, unknown>
//     : {};
// }

// function displayValue(value: unknown): string {
//   if (value === null || value === undefined || value === "") return "N/A";
//   if (Array.isArray(value)) return value.length ? value.map(String).join(", ") : "N/A";
//   if (typeof value === "object") return JSON.stringify(value);
//   return String(value);
// }

// function formatDate(value: unknown, includeTime = false): unknown {
//   if (typeof value === "number" || (typeof value === "string" && /^\d{10,13}$/.test(value))) {
//     const numeric = Number(value);
//     const date = new Date(numeric < 1e12 ? numeric * 1000 : numeric);
//     if (!Number.isNaN(date.getTime())) value = date.toISOString();
//   }
//   if (typeof value !== "string") return value;
//   const date = new Date(value);
//   if (Number.isNaN(date.getTime())) return value;
//   const datePart = [
//     String(date.getUTCDate()).padStart(2, "0"),
//     String(date.getUTCMonth() + 1).padStart(2, "0"),
//     date.getUTCFullYear(),
//   ].join("-");
//   return includeTime
//     ? `${datePart} ${String(date.getUTCHours()).padStart(2, "0")}:${String(date.getUTCMinutes()).padStart(2, "0")} UTC`
//     : datePart;
// }

// function hostRecordId(record: unknown): string {
//   const name = (record as { document?: { name?: string } })?.document?.name;
//   return typeof name === "string" ? name.split("/").pop() ?? "N/A" : "N/A";
// }

// function renderHostRecord(
//   doc: PDFKit.PDFDocument,
//   record: unknown,
//   index: number,
//   total: number
// ): void {
//   const fields = firestoreFields(record);
//   const details = nestedObject(fields.hostDetails);
//   const bank = nestedObject(details.bankDetails);
//   const front = nestedObject(details.adharPreviewFront);
//   const back = nestedObject(details.adharPreviewBack);

//   if (index > 1) doc.addPage();
//   drawSection(doc, `HOST DETAILS — ${index} OF ${total}`);
//   drawRow(doc, "Host record ID", hostRecordId(record));
//   drawRow(doc, "Display ID", fields.idforUi);

//   drawSection(doc, "Personal Information");
//   drawRow(doc, "Name", details.firstFormName);
//   drawRow(doc, "Phone Number", details.phoneNumber ?? fields.phoneNumber);
//   drawRow(doc, "State", details.state);
//   drawRow(doc, "District", details.district);
//   drawRow(doc, "Date of Birth", formatDate(details.dob));
//   drawRow(doc, "Languages Spoken by Host", details.knownLanguages);
//   drawRow(doc, "Nick Name", details.nickname);
//   drawRow(doc, "Real Name", details.realName);
//   drawRow(doc, "Mother Tongue", details.motherLanguage);
//   drawRow(doc, "Last Seen Online", formatDate(fields.lastOnline ?? fields.last_seen, true));

//   drawSection(doc, "Bank Details");
//   drawRow(doc, "Account Holder Name", bank.accountHolderName);
//   drawRow(doc, "Account Number", bank.accountNumber);
//   drawRow(doc, "IFSC Code", bank.ifscCode);
//   drawRow(doc, "Branch", bank.branchName);

//   drawSection(doc, "Aadhaar Details");
//   drawRow(doc, "Aadhaar Number", details.aadhaarCard);
//   drawRow(doc, "Aadhaar Front Image URL", front.url);
//   drawRow(doc, "Aadhaar Back Image URL", back.url);
// }

// function generatePDF(): Promise<void> {
//   if (activeGeneration) return activeGeneration;

//   generationProgress = {
//     status: "running",
//     recordsProcessed: 0,
//     bytesRead: 0,
//     totalBytes: fs.existsSync(JSON_FILE) ? fs.statSync(JSON_FILE).size : 0,
//     percent: 0,
//   };

//   if (!fs.existsSync(JSON_FILE)) {
//     const error = new Error(`JSON file not found: ${JSON_FILE}`);
//     generationProgress = { ...generationProgress, status: "error", error: error.message };
//     return Promise.reject(error);
//   }

//   let totalRecords: number;
//   try {
//     const source = JSON.parse(fs.readFileSync(JSON_FILE, "utf8")) as unknown;
//     if (!Array.isArray(source)) throw new Error("JSON root must be an array.");
//     totalRecords = source.length;
//   } catch (error) {
//     const message = error instanceof Error ? error.message : String(error);
//     generationProgress = { ...generationProgress, status: "error", error: message };
//     return Promise.reject(error);
//   }

//   activeGeneration = new Promise((resolve, reject) => {
//     ensureOutputDirectory();

//     if (!fs.existsSync(JSON_FILE)) {
//       reject(new Error(`JSON file not found: ${JSON_FILE}`));
//       return;
//     }

//     const doc = new PDFDocument({
//       size: "A4",
//       margins: {
//         top: 95,
//         bottom: 45,
//         left: PAGE_MARGIN,
//         right: PAGE_MARGIN,
//       },
//       bufferPages: false,
//       autoFirstPage: true,
//       compress: true,
//     });
//     if (UNICODE_FONT_PATH) doc.registerFont("ReportUnicode", UNICODE_FONT_PATH);

//     const outputStream = fs.createWriteStream(OUTPUT_FILE);

//     let completed = false;
//     let recordCount = 0;

//     const finishWithError = (error: Error): void => {
//       if (completed) return;
//       completed = true;
//       generationProgress = { ...generationProgress, status: "error", error: error.message };
//       activeGeneration = null;

//       inputStream.destroy();
//       doc.destroy();
//       outputStream.destroy();

//       reject(error);
//     };

//     const inputStream = fs.createReadStream(JSON_FILE);

//     doc.on("pageAdded", () => {
//       drawPageHeader(doc);
//     });

//     doc.on("error", finishWithError);
//     outputStream.on("error", finishWithError);
//     inputStream.on("error", finishWithError);

//     outputStream.on("finish", () => {
//       if (completed) return;
//       completed = true;
//       generationProgress = { ...generationProgress, status: "completed", percent: 100 };
//       activeGeneration = null;
//       console.log(`PDF generated: ${OUTPUT_FILE}`);
//       console.log(`Records processed: ${recordCount}`);
//       resolve();
//     });

//     doc.pipe(outputStream);

//     // Draw the first page header.
//     drawPageHeader(doc);

//     // Stream the top-level JSON array one record at a time.
//     const jsonParser = parser.asStream();
//     const arrayStreamer = streamArray.asStream();

//     arrayStreamer.on("data", (record: JSONRecord) => {
//       try {
//         recordCount++;

//         generationProgress = { ...generationProgress, recordsProcessed: recordCount };

//         renderHostRecord(doc, record.value, recordCount, totalRecords);
//       } catch (error) {
//         finishWithError(
//           error instanceof Error ? error : new Error(String(error))
//         );
//       }
//     });

//     arrayStreamer.on("end", () => {
//       if (completed) return;

//       generationProgress = { ...generationProgress, percent: 99 };

//       doc.end();
//     });

//     arrayStreamer.on("error", finishWithError);
//     jsonParser.on("error", finishWithError);

//     inputStream.on("data", (chunk: Buffer) => {
//       const bytesRead = Math.min(
//         generationProgress.totalBytes,
//         generationProgress.bytesRead + chunk.length
//       );
//       generationProgress = {
//         ...generationProgress,
//         bytesRead,
//         percent: generationProgress.totalBytes
//           ? Math.min(99, Math.floor((bytesRead / generationProgress.totalBytes) * 100))
//           : 0,
//       };
//     });

//     inputStream
//       .pipe(jsonParser)
//       .pipe(arrayStreamer);
//   });

//   return activeGeneration;
// }

// // Health check
// app.get("/", (_req: Request, res: Response) => {
//   res.json({
//     success: true,
//     message: "JSON to PDF service is running",
//     source: JSON_FILE,
//   });
// });

// app.get("/progress", (_req: Request, res: Response) => {
//   res.type("html").send(`<!doctype html>
// <html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
// <title>PDF generation progress</title>
// <style>body{font:16px system-ui,sans-serif;max-width:680px;margin:50px auto;padding:0 20px;color:#1e293b}button{padding:10px 16px;background:#1d4ed8;color:white;border:0;border-radius:6px;cursor:pointer}button:disabled{opacity:.55}progress{width:100%;height:22px;margin:18px 0}#state{color:#475569}</style></head>
// <body><h1>Malayalam Host PDF</h1><button id="start">Generate PDF</button><progress id="bar" max="100" value="0"></progress><p id="state">Ready</p><p id="details"></p><a id="download" href="/api/pdf" hidden>Download PDF</a>
// <script>
// const button=document.querySelector('#start'),bar=document.querySelector('#bar'),state=document.querySelector('#state'),details=document.querySelector('#details'),download=document.querySelector('#download');
// async function refresh(){const r=await fetch('/api/pdf/progress'),p=await r.json();bar.value=p.percent;state.textContent=p.status==='running'?'Generating PDF… '+p.percent+'%':p.status==='completed'?'PDF ready':'Status: '+p.status+(p.error?': '+p.error:'');details.textContent=p.recordsProcessed+' records processed · '+(p.bytesRead/1048576).toFixed(1)+' / '+(p.totalBytes/1048576).toFixed(1)+' MB read';button.disabled=p.status==='running';download.hidden=p.status!=='completed';return p.status==='running'}
// button.onclick=async()=>{download.hidden=true;await fetch('/api/pdf/generate',{method:'POST'});poll()};
// async function poll(){if(await refresh())setTimeout(poll,700)}
// poll();
// </script></body></html>`);
// });

// app.get("/api/pdf/progress", (_req: Request, res: Response) => {
//   res.json(generationProgress);
// });

// app.post("/api/pdf/generate", (_req: Request, res: Response) => {
//   if (activeGeneration) {
//     res.status(202).json({ success: true, message: "PDF generation is already running" });
//     return;
//   }

//   void generatePDF().catch((error) => {
//     console.error("PDF generation failed:", error);
//   });
//   res.status(202).json({ success: true, message: "PDF generation started" });
// });

// // Generate and download PDF
// app.get("/api/pdf", async (_req: Request, res: Response) => {
//   try {
//     console.log("Starting PDF generation...");

//     await generatePDF();

//     res.download(OUTPUT_FILE, "tammil-host-report.pdf", (error) => {
//       if (error) {
//         console.error("Download error:", error.message);
//       }
//     });
//   } catch (error) {
//     console.error("PDF generation failed:", error);

//     res.status(500).json({
//       success: false,
//       message:
//         error instanceof Error
//           ? error.message
//           : "PDF generation failed",
//     });
//   }
// });

// app.listen(PORT, () => {
//   console.log(`Server running at http://localhost:${PORT}`);
//   console.log(`JSON source: ${JSON_FILE}`);
//   console.log(`PDF output: ${OUTPUT_FILE}`);
// });
