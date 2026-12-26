
"use strict";

/* =========================================
   OMR INTELLIGENCE — COMPLETE APP.JS
========================================= */

const STORAGE_KEY = "omr_intelligence_exams_v1";
const RESULTS_KEY = "omr_intelligence_results_v1";

const $ = id => document.getElementById(id);

let editingExamId = null;
let selectedScannerExamId = null;

/* =========================================
   STORAGE
========================================= */

function readStorage(key) {
  try {
    const data = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function getExams() {
  return readStorage(STORAGE_KEY);
}

function saveExams(exams) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(exams));
}

function getStudentResults() {
  return readStorage(RESULTS_KEY);
}

function saveStudentResults(results) {
  localStorage.setItem(RESULTS_KEY, JSON.stringify(results));
}

/* =========================================
   HELPERS
========================================= */

function createId() {
  return Date.now().toString(36) +
    Math.random().toString(36).slice(2, 8);
}

function formatDate(date) {
  return new Date(date).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}

function safeFilename(value) {
  return String(value || "student")
    .replace(/[^a-z0-9_-]/gi, "_");
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function showToast(message) {
  const toast = $("toast");
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(showToast.timer);

  showToast.timer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2600);
}

/* =========================================
   NAVIGATION
========================================= */

function navigate(pageName) {
  document.querySelectorAll(".page").forEach(page => {
    page.classList.add("hidden");
  });

  const target = $(pageName);
  if (target) target.classList.remove("hidden");

  document.querySelectorAll(".nav-btn").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === pageName
    );
  });

  const titles = {
    dashboard: "Dashboard",
    create: "Create Examination",
    scanner: "OMR Scanner",
    results: "Student Results",
    history: "Exam History"
  };

  if ($("page-title")) {
    $("page-title").textContent =
      titles[pageName] || "OMR Intelligence";
  }

  if (pageName === "scanner") renderOMRGenerator();
  if (pageName === "dashboard") renderDashboard();
  if (pageName === "results") renderStudentResults();
  if (pageName === "history") renderHistory();
}

document.addEventListener("click", event => {
  const button = event.target.closest("[data-page], [data-goto]");
  if (!button) return;

  const page = button.dataset.page || button.dataset.goto;
  if (page) navigate(page);
});

/* =========================================
   ANSWER KEY GENERATOR
========================================= */

function generateAnswerKey() {
  const count = Number($("question-count")?.value || 0);
  const container = $("answer-key");

  if (!container) return;

  container.innerHTML = "";

  if (!Number.isInteger(count) || count < 1 || count > 300) {
    return;
  }

  const grid = document.createElement("div");
  grid.className = "answer-key-grid";

  for (let i = 1; i <= count; i++) {
    const item = document.createElement("div");
    item.className = "answer-key-item";

    const label = document.createElement("label");
    label.textContent = `Question ${i}`;

    const select = document.createElement("select");
    select.className = "key-answer";
    select.dataset.question = i;

    select.innerHTML = `
      <option value="">Select</option>
      <option value="1">1</option>
      <option value="2">2</option>
      <option value="3">3</option>
      <option value="4">4</option>
    `;

    item.append(label, select);
    grid.appendChild(item);
  }

  container.appendChild(grid);
}

$("question-count")?.addEventListener("input", generateAnswerKey);

/* =========================================
   CREATE / UPDATE EXAM
========================================= */

$("exam-form")?.addEventListener("submit", event => {
  event.preventDefault();

  const name = $("exam-name")?.value.trim();
  const subject = $("subject")?.value.trim();
  const className = $("class-name")?.value.trim();

  const questionCount = Number($("question-count")?.value);
  const correct = Number($("correct-marks")?.value);
  const incorrect = Number($("wrong-marks")?.value);
  const unattempted = Number($("blank-marks")?.value);

  if (!name || !subject || !className) {
    showToast("Please fill all exam details.");
    return;
  }

  if (
    !Number.isInteger(questionCount) ||
    questionCount < 1 ||
    questionCount > 300
  ) {
    showToast("Enter a valid question count.");
    return;
  }

  if (
    !Number.isFinite(correct) ||
    !Number.isFinite(incorrect) ||
    !Number.isFinite(unattempted) ||
    correct < 0 ||
    incorrect > 0 ||
    unattempted < 0
  ) {
    showToast("Enter valid marking values.");
    return;
  }

  const answerElements = document.querySelectorAll(".key-answer");

  if (answerElements.length !== questionCount) {
    showToast("Please generate the answer key first.");
    return;
  }

  const answerKey = [...answerElements].map(select => select.value);

  if (answerKey.some(answer => !["1", "2", "3", "4"].includes(answer))) {
    showToast("Please complete the answer key.");
    return;
  }

  const exams = getExams();

  const examData = {
    id: editingExamId || createId(),
    name,
    subject,
    className,
    questionCount,
    optionCount: 4,
    answerKey,
    marking: {
      correct,
      incorrect,
      unattempted
    },
    maximumMarks: questionCount * correct,
    createdAt: editingExamId
      ? exams.find(exam => exam.id === editingExamId)?.createdAt || Date.now()
      : Date.now(),
    updatedAt: Date.now()
  };

  if (editingExamId) {
    const index = exams.findIndex(exam => exam.id === editingExamId);

    if (index !== -1) exams[index] = examData;

    showToast("Examination updated successfully.");
  } else {
    exams.unshift(examData);
    showToast("Examination created successfully.");
  }

  saveExams(exams);

  editingExamId = null;
  $("exam-form").reset();

  if ($("option-count")) $("option-count").value = 4;

  generateAnswerKey();
  updateExamList();
  renderDashboard();
  renderHistory();
});

/* =========================================
   EDIT EXAM
========================================= */

function editExam(id) {
  const exam = getExams().find(item => item.id === id);
  if (!exam) return;

  editingExamId = id;

  $("exam-name").value = exam.name;
  $("subject").value = exam.subject;
  $("class-name").value = exam.className;
  $("question-count").value = exam.questionCount;
  $("correct-marks").value = exam.marking.correct;
  $("wrong-marks").value = exam.marking.incorrect;
  $("blank-marks").value = exam.marking.unattempted;

  generateAnswerKey();

  document.querySelectorAll(".key-answer").forEach((select, index) => {
    select.value = exam.answerKey[index] || "";
  });

  navigate("create");
  showToast("Edit the details and save your changes.");
}

/* =========================================
   DELETE EXAM
========================================= */

function deleteExam(id) {
  const exam = getExams().find(item => item.id === id);
  if (!exam) return;

  if (!confirm(`Delete "${exam.name}"?`)) return;

  saveExams(getExams().filter(item => item.id !== id));

  updateExamList();
  renderDashboard();
  renderHistory();

  showToast("Examination deleted.");
}

/* =========================================
   EXAM LIST
========================================= */

function updateExamList() {
  const container = $("all-exams");
  if (!container) return;

  const exams = getExams();
  container.innerHTML = "";

  if (!exams.length) {
    container.innerHTML = `
      <div class="scanner-empty">
        No examinations created yet.
      </div>
    `;
    return;
  }

  exams.forEach(exam => {
    const card = document.createElement("div");
    card.className = "exam-card";

    card.innerHTML = `
      <h3>${escapeHTML(exam.name)}</h3>
      <p>Class: ${escapeHTML(exam.className)}</p>
      <p>Subject: ${escapeHTML(exam.subject)}</p>
      <p>Questions: ${exam.questionCount}</p>
      <p>Maximum Marks: ${exam.maximumMarks}</p>
      <p>Created: ${formatDate(exam.createdAt)}</p>
      <button class="secondary-btn" data-edit="${exam.id}">Edit</button>
      <button class="scanner-delete" data-delete-exam="${exam.id}">Delete</button>
    `;

    container.appendChild(card);
  });
}

document.addEventListener("click", event => {
  const editButton = event.target.closest("[data-edit]");
  const deleteButton = event.target.closest("[data-delete-exam]");

  if (editButton) editExam(editButton.dataset.edit);
  if (deleteButton) deleteExam(deleteButton.dataset.deleteExam);
});

/* =========================================
   DASHBOARD
========================================= */

function renderDashboard() {
  const exams = getExams();
  const results = getStudentResults();

  const totalQuestions = exams.reduce(
    (sum, exam) => sum + Number(exam.questionCount || 0), 0
  );

  const average = results.length
    ? results.reduce((sum, result) => {
        const max = Number(result.maximumMarks || 0);
        return sum + (max > 0 ? result.score / max * 100 : 0);
      }, 0) / results.length
    : 0;

  if ($("total-exams")) $("total-exams").textContent = exams.length;
  if ($("total-questions")) $("total-questions").textContent = totalQuestions;
  if ($("total-attempts")) $("total-attempts").textContent = results.length;
  if ($("average-score")) $("average-score").textContent = `${average.toFixed(1)}%`;

  const recent = $("recent-exams");
  if (!recent) return;

  recent.innerHTML = "";

  if (!exams.length) {
    recent.innerHTML = `<div class="scanner-empty">No recent examinations.</div>`;
    return;
  }

  exams.slice(0, 5).forEach(exam => {
    const item = document.createElement("div");
    item.className = "exam-card";

    item.innerHTML = `
      <h3>${escapeHTML(exam.name)}</h3>
      <p>${escapeHTML(exam.className)} · ${escapeHTML(exam.subject)}</p>
      <p>${exam.questionCount} Questions · ${exam.maximumMarks} Marks</p>
    `;

    recent.appendChild(item);
  });
}

/* =========================================
   MANUAL OMR SCANNER
========================================= */

function renderOMRGenerator() {
  const scanner = $("scanner");
  if (!scanner) return;

  const exams = getExams();

  scanner.innerHTML = `
    <div class="manual-scanner">

      <div class="scanner-heading">
        <h2>Manual OMR Evaluation</h2>
        <p>Enter the student's answers and evaluate them automatically.</p>
      </div>

      <div class="scanner-panel">
        <div class="scanner-fields">

          <div class="scanner-field">
            <label>Student Name</label>
            <input id="scanner-student-name"
              type="text" placeholder="Enter student name">
          </div>

          <div class="scanner-field">
            <label>Select Examination</label>
            <select id="scanner-exam-select">
              <option value="">Choose an examination</option>
              ${exams.map(exam => `
                <option value="${exam.id}">
                  ${escapeHTML(exam.name)}
                </option>
              `).join("")}
            </select>
          </div>

        </div>

        <div id="scanner-answer-area">
          <div class="scanner-empty">
            Select an examination to enter answers.
          </div>
        </div>

        <div class="scanner-actions">
          <button type="button" class="scanner-primary" id="scanner-check">
            Check Answers
          </button>

          <button type="button" class="scanner-secondary" id="scanner-reset">
            Reset
          </button>
        </div>

        <div id="scanner-result-output"></div>
      </div>
    </div>
  `;

  $("scanner-exam-select")?.addEventListener("change", event => {
    selectedScannerExamId = event.target.value;
    generateScannerQuestions();
  });

  $("scanner-check")?.addEventListener("click", checkManualAnswers);
  $("scanner-reset")?.addEventListener("click", resetScanner);
}

/* =========================================
   GENERATE STUDENT ANSWER FIELDS
========================================= */

function generateScannerQuestions() {
  const exam = getExams().find(item => item.id === selectedScannerExamId);
  const container = $("scanner-answer-area");

  if (!container) return;

  if (!exam) {
    container.innerHTML = `
      <div class="scanner-empty">
        Select an examination to enter answers.
      </div>
    `;
    return;
  }

  let html = `
    <div style="margin-top:22px">
      <h3>Student Answers</h3>
      <p style="color:var(--muted);font-size:12px;margin-top:7px">
        Select option 1, 2, 3 or 4. Leave blank if not attempted.
      </p>
      <div class="scanner-question-grid">
  `;

  for (let i = 1; i <= exam.questionCount; i++) {
    html += `
      <div class="scanner-question">
        <label>Q${i}</label>
        <select class="answer-select" data-question="${i}">
          <option value="">Blank</option>
          <option value="1">1</option>
          <option value="2">2</option>
          <option value="3">3</option>
          <option value="4">4</option>
        </select>
      </div>
    `;
  }

  html += `
      </div>
    </div>
  `;

  container.innerHTML = html;

  if ($("scanner-result-output")) {
    $("scanner-result-output").innerHTML = "";
  }
}

/* =========================================
   CHECK ANSWERS
========================================= */

function checkManualAnswers() {
  const exam = getExams().find(item => item.id === selectedScannerExamId);
  const studentName = $("scanner-student-name")?.value.trim();

  if (!exam) {
    showToast("Please select an examination.");
    return;
  }

  if (!studentName) {
    showToast("Please enter the student's name.");
    return;
  }

  const fields = [...document.querySelectorAll(".answer-select")];

  if (fields.length !== exam.questionCount) {
    showToast("Please select an examination first.");
    return;
  }

  const answers = fields.map(field => field.value);

  let correctCount = 0;
  let wrongCount = 0;
  let blankCount = 0;
  let score = 0;

  const review = answers.map((answer, index) => {
    const correctAnswer = exam.answerKey[index];

    let status;

    if (!answer) {
      blankCount++;
      score += exam.marking.unattempted;
      status = "Not Attempted";
    } else if (answer === correctAnswer) {
      correctCount++;
      score += exam.marking.correct;
      status = "Correct";
    } else {
      wrongCount++;
      score += exam.marking.incorrect;
      status = "Wrong";
    }

    return {
      question: index + 1,
      answer: answer || "—",
      correctAnswer,
      status
    };
  });

  score = Number(score.toFixed(2));

  const result = {
    id: createId(),
    examId: exam.id,
    examName: exam.name,
    studentName,
    answers,
    review,
    correctCount,
    wrongCount,
    blankCount,
    score,
    maximumMarks: exam.maximumMarks,
    marking: { ...exam.marking },
    createdAt: Date.now()
  };

  const results = getStudentResults();
  results.unshift(result);
  saveStudentResults(results);

  displayScannerResult(result);

  renderDashboard();
  showToast("Answers checked and result saved.");
}

/* =========================================
   DISPLAY SCANNER RESULT
========================================= */

function displayScannerResult(result) {
  const container = $("scanner-result-output");
  if (!container) return;

  const percentage = result.maximumMarks > 0
    ? (result.score / result.maximumMarks * 100).toFixed(1)
    : "0.0";

  container.innerHTML = `
    <div style="margin-top:25px">
      <h3>Evaluation Result</h3>

      <div class="scanner-score">
        <h2>${result.score} / ${result.maximumMarks}</h2>
        <p>${percentage}% Score</p>
        <p style="margin-top:7px">${escapeHTML(result.studentName)}</p>
      </div>

      <div class="scanner-stats">
        <div class="scanner-stat">
          <p>Correct</p>
          <h3>${result.correctCount}</h3>
        </div>

        <div class="scanner-stat">
          <p>Wrong</p>
          <h3>${result.wrongCount}</h3>
        </div>

        <div class="scanner-stat">
          <p>Not Attempted</p>
          <h3>${result.blankCount}</h3>
        </div>
      </div>

      <div class="scanner-table-wrap">
        <table class="scanner-table">
          <thead>
            <tr>
              <th>Q. No.</th>
              <th>Student Answer</th>
              <th>Correct Answer</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${result.review.map(item => `
              <tr>
                <td>${item.question}</td>
                <td>${item.answer}</td>
                <td>${item.correctAnswer}</td>
                <td>${item.status}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>

      <div class="scanner-actions">
        <button class="scanner-primary" id="download-current-pdf">
          Download Answer Sheet PDF
        </button>
      </div>
    </div>
  `;

  $("download-current-pdf")?.addEventListener("click", () => {
    downloadStudentPDF(result.id);
  });
}

/* =========================================
   RESET SCANNER
========================================= */

function resetScanner() {
  if ($("scanner-student-name")) {
    $("scanner-student-name").value = "";
  }

  if ($("scanner-exam-select")) {
    $("scanner-exam-select").value = "";
  }

  selectedScannerExamId = null;

  const area = $("scanner-answer-area");

  if (area) {
    area.innerHTML = `
      <div class="scanner-empty">
        Select an examination to enter answers.
      </div>
    `;
  }

  if ($("scanner-result-output")) {
    $("scanner-result-output").innerHTML = "";
  }

  showToast("Scanner reset.");
}

/* =========================================
   STUDENT RESULTS
========================================= */

function renderStudentResults() {
  const container = $("student-results");
  if (!container) return;

  const results = getStudentResults();

  container.innerHTML = `
    <div class="results-toolbar">
      <span class="results-count">
        Total Results: ${results.length}
      </span>

      ${results.length ? `
        <button class="scanner-delete" id="delete-all-results">
          Delete All Results
        </button>
      ` : ""}
    </div>
  `;

  if (!results.length) {
    container.innerHTML += `
      <div class="scanner-empty">
        No student results available yet.
      </div>
    `;
    return;
  }

  results.forEach(result => {
    const card = document.createElement("div");
    card.className = "result-card";

    card.innerHTML = `
      <h3>${escapeHTML(result.studentName)}</h3>
      <p>Examination: ${escapeHTML(result.examName)}</p>
      <p>Score: <strong>${result.score} / ${result.maximumMarks}</strong></p>
      <p>Correct: ${result.correctCount} · Wrong: ${result.wrongCount} · Blank: ${result.blankCount}</p>
      <p>Date: ${formatDate(result.createdAt)}</p>

      <div class="scanner-actions">
        <button class="scanner-download" data-download="${result.id}">
          Download PDF
        </button>

        <button class="scanner-delete" data-delete-result="${result.id}">
          Delete Result
        </button>
      </div>
    `;

    container.appendChild(card);
  });
}

document.addEventListener("click", event => {
  const downloadButton = event.target.closest("[data-download]");
  const deleteButton = event.target.closest("[data-delete-result]");

  if (downloadButton) {
    downloadStudentPDF(downloadButton.dataset.download);
  }

  if (deleteButton) {
    deleteStudentResult(deleteButton.dataset.deleteResult);
  }

  if (event.target.id === "delete-all-results") {
    deleteAllStudentResults();
  }
});

/* =========================================
   DELETE SINGLE RESULT
========================================= */

function deleteStudentResult(id) {
  if (!confirm("Delete this student's result?")) return;

  saveStudentResults(
    getStudentResults().filter(result => result.id !== id)
  );

  renderStudentResults();
  renderDashboard();

  showToast("Result deleted.");
}

/* =========================================
   DELETE ALL RESULTS
========================================= */

function deleteAllStudentResults() {
  if (!confirm("Delete ALL student results? This cannot be undone.")) {
    return;
  }

  saveStudentResults([]);

  renderStudentResults();
  renderDashboard();

  showToast("All student results deleted.");
}

/* =========================================
   VIBRANT PREMIUM PDF SCORECARD
   AUTO-WRAPPING EXAMINATION NAME
========================================= */

function downloadStudentPDF(id) {
  const result = getStudentResults().find(item => item.id === id);

  if (!result) {
    showToast("Result not found.");
    return;
  }

  if (!window.jspdf || !window.jspdf.jsPDF) {
    showToast("PDF library not loaded.");
    return;
  }

  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF("p", "mm", "a4");

  const W = 210;

  const C = {
    purple: [91, 52, 165],
    dark: [43, 25, 87],
    violet: [119, 83, 207],
    lightPurple: [242, 234, 255],
    lavender: [230, 215, 255],
    gold: [255, 183, 55],
    cream: [255, 247, 231],
    mint: [225, 247, 238],
    blue: [225, 244, 250],
    green: [48, 151, 94],
    red: [225, 65, 91],
    grey: [135, 130, 160],
    white: [255, 255, 255],
    text: [43, 39, 65]
  };

  const score = Number(result.score || 0);
  const maximum = Number(result.maximumMarks || 0);

  const percentage = maximum > 0
    ? score / maximum * 100
    : 0;

  const review = Array.isArray(result.review) ? result.review : [];

  const marking = result.marking || {
    correct: 0,
    incorrect: 0,
    unattempted: 0
  };

  function fill(color) {
    pdf.setFillColor(...color);
  }

  function stroke(color) {
    pdf.setDrawColor(...color);
  }

  function write(text, x, y, size = 10, color = C.text, style = "normal", options = {}) {
    pdf.setFont("helvetica", style);
    pdf.setFontSize(size);
    pdf.setTextColor(...color);
    pdf.text(String(text ?? ""), x, y, options);
  }

  function card(x, y, w, h, color, border = null, radius = 4) {
    fill(color);

    if (border) {
      stroke(border);
      pdf.setLineWidth(0.5);
      pdf.roundedRect(x, y, w, h, radius, radius, "FD");
    } else {
      pdf.roundedRect(x, y, w, h, radius, radius, "F");
    }
  }

  // AUTOMATIC TEXT WRAPPING
  function wrappedText(text, x, y, maxWidth, fontSize = 9, color = C.dark) {
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(fontSize);
    pdf.setTextColor(...color);

    const lines = pdf.splitTextToSize(
      String(text || "—"),
      maxWidth
    );

    pdf.text(lines, x, y);

    return lines.length;
  }

  function drawHeader() {
    card(0, 0, W, 48, C.lightPurple);

    fill(C.purple);
    pdf.circle(25, 22, 11, "F");

    write("O", 25, 26, 19, C.white, "bold", {
      align: "center"
    });

    write("OMR INTELLIGENCE", 43, 19, 21, C.dark, "bold");

    write("SMART EXAMINATION SYSTEM", 44, 26, 8, C.purple, "bold");

    write("EVALUATE  •  ANALYZE  •  EXCEL", 198, 34, 8, C.purple, "bold", {
      align: "right"
    });

    fill(C.gold);
    pdf.circle(188, 12, 4, "F");

    card(43, 34, 95, 8, C.purple);

    write("STUDENT PERFORMANCE REPORT", 90.5, 39.5, 8, C.white, "bold", {
      align: "center"
    });
  }

  function drawFirstPage() {
    drawHeader();

    // STUDENT DETAILS — DYNAMIC HEIGHT
    const cardX = 12;
    const cardY = 54;
    const cardW = 186;

    const leftX = 19;
    const labelX = 19;
    const colonX = 67;
    const valueX = 73;
    const valueWidth = 53;

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(9);

    const studentLines = pdf.splitTextToSize(
      String(result.studentName || "—"),
      valueWidth
    );

    const examLines = pdf.splitTextToSize(
      String(result.examName || "—"),
      valueWidth
    );

    const studentHeight = studentLines.length * 4.5;
    const examHeight = examLines.length * 4.5;

    const dateHeight = 5;

    const detailsHeight =
      17 + studentHeight + examHeight + dateHeight + 10;

    const detailsCardHeight = Math.max(53, detailsHeight);

    card(
      cardX,
      cardY,
      cardW,
      detailsCardHeight,
      C.lightPurple,
      C.lavender
    );

    write("STUDENT DETAILS", leftX, 62, 9, C.purple, "bold");

    let detailY = 72;

    write("Student Name", labelX, detailY, 8, C.grey, "bold");
    write(":", colonX, detailY, 8, C.grey);

    wrappedText(
      result.studentName,
      valueX,
      detailY,
      valueWidth,
      9,
      C.dark
    );

    detailY += Math.max(9, studentHeight + 4);

    write("Examination", labelX, detailY, 8, C.grey, "bold");
    write(":", colonX, detailY, 8, C.grey);

    wrappedText(
      result.examName,
      valueX,
      detailY,
      valueWidth,
      9,
      C.dark
    );

    detailY += Math.max(9, examHeight + 4);

    write("Date", labelX, detailY, 8, C.grey, "bold");
    write(":", colonX, detailY, 8, C.grey);
    write(formatDate(result.createdAt), valueX, detailY, 9, C.dark, "bold");

    // DIVIDER MOVES ACCORDING TO DETAILS CARD HEIGHT
    const dividerX = 132;

    stroke(C.violet);
    pdf.setLineWidth(0.7);
    pdf.line(
      dividerX,
      cardY + 7,
      dividerX,
      cardY + detailsCardHeight - 7
    );

    // SCORE CARD
    const scoreCardY = cardY + (detailsCardHeight - 38) / 2;

    card(
      139,
      scoreCardY,
      51,
      38,
      C.white,
      C.lavender
    );

    write(
      "FINAL SCORE",
      164.5,
      scoreCardY + 8,
      8,
      C.purple,
      "bold",
      { align: "center" }
    );

    write(
      `${score} / ${maximum}`,
      164.5,
      scoreCardY + 23,
      17,
      C.dark,
      "bold",
      { align: "center" }
    );

    card(
      146,
      scoreCardY + 27,
      37,
      7,
      C.purple
    );

    write(
      `${percentage.toFixed(1)}%`,
      164.5,
      scoreCardY + 32,
      7,
      C.white,
      "bold",
      { align: "center" }
    );

    // MARKING SCHEME
    const sectionY = cardY + detailsCardHeight + 6;

    card(12, sectionY, 65, 47, C.cream, [255, 220, 170]);

    write("MARKING SCHEME", 18, sectionY + 9, 9, C.purple, "bold");

    const markingRows = [
      ["Correct", `+${marking.correct}`, C.green],
      ["Wrong", String(marking.incorrect), C.red],
      ["Not Attempted", String(marking.unattempted), C.grey]
    ];

    markingRows.forEach((item, index) => {
      const y = sectionY + 20 + index * 9;

      fill(item[2]);
      pdf.circle(21, y - 1, 2, "F");

      write(item[0], 27, y, 8, C.text);
      write(item[1], 69, y, 8, C.dark, "bold", {
        align: "right"
      });
    });

    // STATISTICS
    card(82, sectionY, 116, 47, C.blue, [180, 225, 238]);

    write("PERFORMANCE STATISTICS", 89, sectionY + 9, 9, C.purple, "bold");

    const stats = [
      { label: "CORRECT", value: result.correctCount, color: C.green, x: 102 },
      { label: "WRONG", value: result.wrongCount, color: C.red, x: 140 },
      { label: "BLANK", value: result.blankCount, color: C.grey, x: 179 }
    ];

    stats.forEach(stat => {
      fill(stat.color);
      pdf.circle(stat.x, sectionY + 22, 4, "F");

      write(String(stat.value), stat.x, sectionY + 35, 14, C.dark, "bold", {
        align: "center"
      });

      write(stat.label, stat.x, sectionY + 41, 6, C.grey, "bold", {
        align: "center"
      });
    });

    // ANALYSIS HEADING
    const analysisY = sectionY + 53;

    card(12, analysisY, 186, 10, C.purple);

    write(
      "QUESTION-WISE ANALYSIS",
      18,
      analysisY + 6.7,
      9,
      C.white,
      "bold"
    );

    return analysisY + 14;
  }

  function drawTableHeader(y) {
    card(12, y, 186, 9, C.lightPurple);

    const headers = [
      ["Q. NO.", 21],
      ["YOUR ANSWER", 53],
      ["CORRECT ANSWER", 101],
      ["STATUS", 169]
    ];

    headers.forEach(([text, x]) => {
      write(text, x, y + 6, 7, C.purple, "bold", {
        align: text === "STATUS" ? "center" : "left"
      });
    });

    return y + 9;
  }

  function drawTableRow(item, index, y) {
    const rowColor = index % 2 === 0
      ? C.white
      : C.lightPurple;

    card(12, y, 186, 8, rowColor, null, 1);

    write(item.question, 21, y + 5.5, 8, C.dark, "bold");
    write(item.answer, 53, y + 5.5, 8, C.text);
    write(item.correctAnswer, 101, y + 5.5, 8, C.text);

    let statusColor = C.grey;

    if (item.status === "Correct") statusColor = C.green;
    if (item.status === "Wrong") statusColor = C.red;

    fill(statusColor);
    pdf.roundedRect(151, y + 1.5, 37, 5, 2, 2, "F");

    write(item.status, 169.5, y + 5.1, 6.5, C.white, "bold", {
      align: "center"
    });
  }

  function drawFooter() {
    const pageHeight = pdf.internal.pageSize.height;

    card(12, pageHeight - 15, 186, 9, C.lightPurple);

    write(
      "OMR INTELLIGENCE  |  Smart Examination System",
      18,
      pageHeight - 9.5,
      7,
      C.purple,
      "bold"
    );

    write(
      "Generated Report",
      192,
      pageHeight - 9.5,
      7,
      C.purple,
      "bold",
      { align: "right" }
    );
  }

  // FIRST PAGE
  let y = drawFirstPage();

  y = drawTableHeader(y);

  // QUESTION-WISE TABLE
  review.forEach((item, index) => {
    if (y + 8 > 274) {
      pdf.addPage();

      y = 18;

      write(
        "QUESTION-WISE ANALYSIS — CONTINUED",
        12,
        y,
        11,
        C.purple,
        "bold"
      );

      y += 8;
      y = drawTableHeader(y);
    }

    drawTableRow(item, index, y);
    y += 8;
  });

  // MOTIVATIONAL SECTION
  if (y + 25 > 273) {
    pdf.addPage();
    y = 35;
  } else {
    y += 5;
  }

  card(12, y, 186, 19, C.lightPurple);

  write(
    "GREAT EFFORT!",
    105,
    y + 7,
    11,
    C.purple,
    "bold",
    { align: "center" }
  );

  write(
    "Keep learning, keep improving and aim higher.",
    105,
    y + 14,
    8,
    C.dark,
    "italic",
    { align: "center" }
  );

  // FOOTER ON EVERY PAGE
  const totalPages = pdf.internal.getNumberOfPages();

  for (let page = 1; page <= totalPages; page++) {
    pdf.setPage(page);
    drawFooter();
  }

  pdf.save(
    `${safeFilename(result.studentName)}_OMR_Scorecard.pdf`
  );
}

/* =========================================
   EXAM HISTORY
========================================= */

function renderHistory() {
  const container = $("history-content");
  if (!container) return;

  const exams = getExams();

  container.innerHTML = "";

  if (!exams.length) {
    container.innerHTML = `
      <div class="scanner-empty">
        No examination history available.
      </div>
    `;
    return;
  }

  exams.forEach(exam => {
    const item = document.createElement("div");
    item.className = "exam-card";

    item.innerHTML = `
      <h3>${escapeHTML(exam.name)}</h3>
      <p>Class: ${escapeHTML(exam.className)}</p>
      <p>Subject: ${escapeHTML(exam.subject)}</p>
      <p>Questions: ${exam.questionCount}</p>
      <p>Created: ${formatDate(exam.createdAt)}</p>
    `;

    container.appendChild(item);
  });
}

/* =========================================
   INITIALIZE APP
========================================= */

function initializeApp() {
  generateAnswerKey();
  updateExamList();
  renderDashboard();
  renderHistory();
  renderStudentResults();

  navigate("dashboard");
}

document.addEventListener("DOMContentLoaded", initializeApp);
