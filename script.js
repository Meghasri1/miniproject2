// ===== global data =====
let allCourses = [];     // every Course object
let filteredCourses = []; // after filter + sort

// ===== Course class =====
class Course {
  constructor(raw) {
    this.id          = raw.id ?? "Unknown ID";
    this.title       = raw.title ?? "Untitled";
    this.department  = raw.department ?? "Unknown";
    this.level       = raw.level ?? "Unknown";
    this.credits     = raw.credits ?? "N/A";
    this.instructor  = raw.instructor ?? "Unknown Instructor";
    this.description = raw.description ?? "No description.";
    this.semester    = raw.semester ?? "Unknown Semester";
  }

  static fromRaw(raw) {
    return new Course(raw);
  }

  listSummary() {
    return {
      id: this.id,
      title: this.title
    };
  }

  detailHTML() {
    return `
      <h2>${escapeHTML(this.id)}</h2>
      <p><strong>Title:</strong> ${escapeHTML(this.title)}</p>
      <p><strong>Department:</strong> ${escapeHTML(this.department)}</p>
      <p><strong>Level:</strong> ${escapeHTML(String(this.level))}</p>
      <p><strong>Credits:</strong> ${escapeHTML(String(this.credits))}</p>
      <p><strong>Instructor:</strong> ${escapeHTML(this.instructor)}</p>
      <p><strong>Semester:</strong> ${escapeHTML(this.semester)}</p>
      <p>${escapeHTML(this.description)}</p>
    `;
  }
}

function escapeHTML(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// ===== grab elements =====
const fileInput       = document.getElementById("file-input");
const loadBtn         = document.getElementById("load-btn");
const statusMsg       = document.getElementById("status-msg");
const errorMsg        = document.getElementById("error-msg");
const courseListEl    = document.getElementById("course-list");
const courseDetailsEl = document.getElementById("course-details");

const filterDeptEl    = document.getElementById("filter-department");
const filterLevelEl   = document.getElementById("filter-level");
const filterCreditsEl = document.getElementById("filter-credits");
const filterInstEl    = document.getElementById("filter-instructor");
const sortSelectEl    = document.getElementById("sort-select");

// ===== event listeners =====
loadBtn.addEventListener("click", handleLoadClick);
filterDeptEl.addEventListener("change", applyFiltersAndSort);
filterLevelEl.addEventListener("change", applyFiltersAndSort);
filterCreditsEl.addEventListener("change", applyFiltersAndSort);
filterInstEl.addEventListener("change", applyFiltersAndSort);
sortSelectEl.addEventListener("change", applyFiltersAndSort);

// ===== load JSON file =====
function handleLoadClick() {
  clearMessages();

  if (!fileInput.files || fileInput.files.length === 0) {
    showError("Please choose a JSON file first.");
    return;
  }

  const file = fileInput.files[0];
  const reader = new FileReader();

  reader.onload = (e) => {
    try {
      const text = e.target.result;
      const data = JSON.parse(text);

      if (!Array.isArray(data)) {
        showError("Invalid JSON file format.");
        allCourses = [];
        filteredCourses = [];
        renderCourseList();
        renderCourseDetails(null);
        return;
      }

      allCourses = data.map(obj => Course.fromRaw(obj));
      statusMsg.textContent = `Loaded ${allCourses.length} course(s).`;

      buildFilterOptions(allCourses);
      applyFiltersAndSort();
    } catch (err) {
      console.error(err);
      showError("Invalid JSON file format.");
    }
  };

  reader.onerror = () => {
    showError("Error reading file.");
  };

  reader.readAsText(file);
}

// ===== build dropdown options using Set =====
function buildFilterOptions(courses) {
  const deptSet    = new Set();
  const levelSet   = new Set();
  const creditsSet = new Set();
  const instSet    = new Set();

  for (const c of courses) {
    if (c.department) deptSet.add(c.department);
    if (c.level !== "Unknown") levelSet.add(String(c.level));
    if (c.credits !== "N/A") creditsSet.add(String(c.credits));
    if (c.instructor && c.instructor !== "Unknown Instructor")
      instSet.add(c.instructor);
  }

  fillSelect(filterDeptEl, deptSet);
  fillSelect(filterLevelEl, levelSet);
  fillSelect(filterCreditsEl, creditsSet);
  fillSelect(filterInstEl, instSet);
}

function fillSelect(selectEl, setValues) {
  selectEl.innerHTML = "";
  const allOpt = document.createElement("option");
  allOpt.value = "";
  allOpt.textContent = "All";
  selectEl.appendChild(allOpt);

  [...setValues].sort().forEach(v => {
    const opt = document.createElement("option");
    opt.value = v;
    opt.textContent = v;
    selectEl.appendChild(opt);
  });
}

// ===== filter + sort pipeline =====
function applyFiltersAndSort() {
  if (allCourses.length === 0) {
    filteredCourses = [];
    renderCourseList();
    renderCourseDetails(null);
    return;
  }

  const dep  = filterDeptEl.value;
  const lvl  = filterLevelEl.value;
  const cr   = filterCreditsEl.value;
  const inst = filterInstEl.value;

  // required: use filter()
  filteredCourses = allCourses.filter(c => {
    if (dep && c.department !== dep) return false;
    if (lvl && String(c.level) !== lvl) return false;
    if (cr  && String(c.credits) !== cr) return false;
    if (inst && c.instructor !== inst) return false;
    return true;
  });

  filteredCourses = sortCourses(filteredCourses, sortSelectEl.value);

  renderCourseList();
  renderCourseDetails(null);
}

// ===== sorting =====
function sortCourses(arr, sortValue) {
  if (!sortValue) return arr.slice();

  const [key, dir] = sortValue.split("-");
  const asc = (dir === "asc");

  const copy = arr.slice(); // don’t mutate original

  // required: use sort()
  copy.sort((a, b) => {
    let cmp = 0;

    if (key === "id") {
      cmp = String(a.id).localeCompare(String(b.id), undefined, { numeric: true });
    } else if (key === "title") {
      cmp = a.title.localeCompare(b.title);
    } else if (key === "semester") {
      cmp = semesterToNumber(a.semester) - semesterToNumber(b.semester);
    }

    return asc ? cmp : -cmp;
  });

  return copy;
}

function semesterToNumber(s) {
  if (!s) return Number.MAX_SAFE_INTEGER;

  const parts = s.split(" "); // e.g. ["Fall", "2026"]
  if (parts.length !== 2) return Number.MAX_SAFE_INTEGER;

  const term = parts[0];
  const year = parseInt(parts[1], 10);
  if (isNaN(year)) return Number.MAX_SAFE_INTEGER;

  let index;
  switch (term) {
    case "Winter": index = 1; break;
    case "Spring": index = 2; break;
    case "Summer": index = 3; break;
    case "Fall":   index = 4; break;
    default:       index = 9;
  }
  return year * 10 + index;
}

// ===== rendering =====
function renderCourseList() {
  courseListEl.innerHTML = "";

  if (filteredCourses.length === 0) {
    if (allCourses.length === 0) {
      courseListEl.textContent = "";
    } else {
      courseListEl.textContent = "No courses match the filters.";
    }
    return;
  }

  filteredCourses.forEach(course => {
    const li = document.createElement("li");
    li.className = "course-item";

    const summary = course.listSummary();

    const idDiv = document.createElement("div");
    idDiv.className = "course-id";
    idDiv.textContent = summary.id;

    const titleDiv = document.createElement("div");
    titleDiv.className = "course-title";
    titleDiv.textContent = summary.title;

    li.appendChild(idDiv);
    li.appendChild(titleDiv);

    li.addEventListener("click", () => {
      renderCourseDetails(course);
    });

    courseListEl.appendChild(li);
  });
}

function renderCourseDetails(course) {
  if (!course) {
    courseDetailsEl.innerHTML = "<p>Select a course to see details.</p>";
    return;
  }
  courseDetailsEl.innerHTML = course.detailHTML();
}

// ===== messages =====
function showError(msg) {
  errorMsg.textContent = msg;
}

function clearMessages() {
  errorMsg.textContent = "";
  statusMsg.textContent = "";
}
