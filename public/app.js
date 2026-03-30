const state = {
  token: localStorage.getItem("token") || "",
  role: localStorage.getItem("role") || "",
  name: localStorage.getItem("name") || "",
  adminPreviewGroupId: localStorage.getItem("adminPreviewGroupId") || "",
  studentUi: {
    tab: "tasks",
    courseId: "",
    themeId: "",
    assignmentId: "",
    activeTest: null,
  },
};

const loginView = document.getElementById("loginView");
const appView = document.getElementById("appView");
const adminView = document.getElementById("adminView");
const studentView = document.getElementById("studentView");
const welcome = document.getElementById("welcome");
const roleBadge = document.getElementById("roleBadge");
const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");
const showLoginBtn = document.getElementById("showLoginBtn");
const showRegisterBtn = document.getElementById("showRegisterBtn");

function statusClass(status) {
  if (status === "выполнено") return "ok";
  if (status === "в процессе" || status === "не начато") return "warn";
  return "bad";
}

function formatDateTime(value, fallback = "-") {
  return value ? new Date(value).toLocaleString("ru-RU") : fallback;
}

function courseStats(course) {
  const assignments = course.themes.flatMap((theme) => theme.assignments);
  return {
    total: assignments.length,
    completed: assignments.filter((item) => item.status === "выполнено").length,
    overdue: assignments.filter((item) => item.status === "просрочено").length,
  };
}

function ensureStudentSelection(courses) {
  if (!courses.length) {
    state.studentUi.courseId = "";
    state.studentUi.themeId = "";
    state.studentUi.assignmentId = "";
    state.studentUi.activeTest = null;

    return {
      selectedCourse: null,
      selectedTheme: null,
      selectedAssignment: null,
      themeAssignments: [],
    };
  }

  const selectedCourse = courses.find((course) => String(course.id) === String(state.studentUi.courseId)) || courses[0];
  const themes = selectedCourse.themes || [];
  const selectedTheme = themes.find((theme) => String(theme.id) === String(state.studentUi.themeId)) || themes[0] || null;
  const themeAssignments = selectedTheme?.assignments || [];
  const selectedAssignment =
    themeAssignments.find((assignment) => String(assignment.id) === String(state.studentUi.assignmentId)) || themeAssignments[0] || null;

  state.studentUi.courseId = selectedCourse ? String(selectedCourse.id) : "";
  state.studentUi.themeId = selectedTheme ? String(selectedTheme.id) : "";
  state.studentUi.assignmentId = selectedAssignment ? String(selectedAssignment.id) : "";

  if (
    state.studentUi.activeTest &&
    (!selectedAssignment || String(state.studentUi.activeTest.assignment.id) !== String(selectedAssignment.id))
  ) {
    state.studentUi.activeTest = null;
  }

  return {
    selectedCourse,
    selectedTheme,
    selectedAssignment,
    themeAssignments,
  };
}

async function api(url, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;

  const response = await fetch(url, { ...options, headers, cache: "no-store" });
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || "Ошибка запроса");
  }

  return data;
}

function setAuth(data) {
  state.token = data.token;
  state.role = data.role;
  state.name = data.name;
  localStorage.setItem("token", data.token);
  localStorage.setItem("role", data.role);
  localStorage.setItem("name", data.name);
}

function clearAuth() {
  state.token = "";
  state.role = "";
  state.name = "";
  localStorage.removeItem("token");
  localStorage.removeItem("role");
  localStorage.removeItem("name");
}

function showAuthForm(mode) {
  const loginError = document.getElementById("loginError");
  const registerError = document.getElementById("registerError");
  loginError.textContent = "";
  registerError.textContent = "";

  if (mode === "register") {
    loginForm.classList.add("hidden");
    registerForm.classList.remove("hidden");
  } else {
    registerForm.classList.add("hidden");
    loginForm.classList.remove("hidden");
  }
}

async function renderAdmin() {
  const [dashboard, courses, categories, groups, grades] = await Promise.all([
    api("/api/admin/dashboard"),
    api("/api/courses"),
    api("/api/categories"),
    api("/api/groups"),
    api("/api/admin/grades"),
  ]);

  const assignedGroups = groups.filter((g) => g.course_id);
  const unassignedGroups = groups.filter((g) => !g.course_id);

  adminView.innerHTML = `
    <section class="panel card">
      <h3>Панель администратора</h3>
      <div class="row">
        <div><b>Выполнено:</b> ${dashboard.completed}</div>
        <div><b>Просрочено:</b> ${dashboard.overdue}</div>
      </div>
      <table class="responsive-table">
        <thead><tr><th>Группа</th><th>Студентов</th><th>Средний балл</th></tr></thead>
        <tbody>
          ${dashboard.groupStats
            .map(
              (g) => `<tr><td data-label="Группа">${g.name}</td><td data-label="Студентов">${g.students}</td><td data-label="Средний балл">${g.avg_score ?? "-"}</td></tr>`
            )
            .join("")}
        </tbody>
      </table>
    </section>

    <section class="panel card grid-2">
      <form id="createCategoryForm" class="form-grid">
        <h4>Категории</h4>
        <input name="name" placeholder="Например: Экзамен" required />
        <button>Создать категорию</button>
        <div>${categories.map((c) => `<span>${c.id}. ${c.name}</span>`).join(" | ")}</div>
      </form>

      <form id="createCourseForm" class="form-grid">
        <h4>Курс и группа</h4>
        <select name="existingGroupId">
          <option value="">Выбрать зарегистрированную группу</option>
          ${unassignedGroups.map((g) => `<option value="${g.id}">${g.name}</option>`).join("")}
        </select>
        <small>Можно выбрать группу, которую студент указал при регистрации, или ввести новую.</small>
        <input name="title" placeholder="Название курса" required />
        <input name="description" placeholder="Описание" />
        <input name="groupName" placeholder="Новая группа (если не выбрана существующая)" />
        <button>Создать курс</button>
      </form>
    </section>

    <section class="panel card">
      <form id="createThemeForm" class="form-grid grid-2">
        <h4>Тема</h4><div></div>
        <select name="courseId" required>
          <option value="">Выберите курс</option>
          ${courses.map((c) => `<option value="${c.id}">${c.title}</option>`).join("")}
        </select>
        <input name="title" placeholder="Название темы" required />
        <textarea name="description" placeholder="Описание темы"></textarea>
        <button>Создать тему</button>
      </form>
    </section>

    <section class="panel card">
      <form id="createAssignmentForm" class="form-grid">
        <h4>Задание / Тест</h4>
        <div class="grid-2">
          <select name="themeId" required><option value="">Тема</option></select>
          <select name="targetGroupId" required>
            <option value="">Группа</option>
            ${assignedGroups.map((g) => `<option value="${g.id}">${g.name}</option>`).join("")}
          </select>
          <select name="type" required>
            <option value="TEST">TEST</option>
            <option value="DOCUMENT">DOCUMENT</option>
          </select>
          <select name="categoryId">
            <option value="">Категория</option>
            ${categories.map((c) => `<option value="${c.id}">${c.name}</option>`).join("")}
          </select>
          <input name="title" placeholder="Название" required />
          <input name="maxScore" type="number" min="1" max="100" value="100" required />
          <input name="startAt" type="datetime-local" />
          <input name="deadline" type="datetime-local" />
        </div>
        <textarea name="description" placeholder="Описание"></textarea>

        <label>Файл задания (для DOCUMENT): <input name="taskFile" type="file" /></label>

        <label>Вопросы теста (JSON, для TEST):
          <textarea name="questions" rows="5" placeholder='[{"text":"2+2?","answers":[{"text":"4","isCorrect":true},{"text":"5","isCorrect":false}]}]'></textarea>
        </label>

        <button>Создать задание</button>
      </form>
    </section>

    <section class="panel card">
      <h4>Оценки и ручная корректировка</h4>
      <table class="responsive-table">
        <thead>
          <tr><th>ID</th><th>Студент</th><th>Задание</th><th>Оценка</th><th>Действия</th></tr>
        </thead>
        <tbody>
          ${grades
            .map(
              (g) => `<tr>
                <td data-label="ID">${g.id}</td>
                <td data-label="Студент">${g.student_name}</td>
                <td data-label="Задание">${g.assignment_title}</td>
                <td data-label="Оценка">${g.score ?? "-"}</td>
                <td data-label="Действия" class="row">
                  <input type="number" min="0" max="100" value="${g.score ?? 0}" id="score-${g.id}" style="width:90px" />
                  <button data-action="score" data-id="${g.id}">Сохранить</button>
                  <button data-action="reopen" data-id="${g.id}" class="secondary">Повтор</button>
                </td>
              </tr>`
            )
            .join("")}
        </tbody>
      </table>
      <div class="row">
        <button id="exportGradesBtn" type="button">Экспорт CSV</button>
      </div>
    </section>

    <section class="panel card">
      <h4>Проверка видимости заданий для группы</h4>
      <div class="row">
        <select id="previewGroupSelect">
          <option value="">Выберите группу</option>
          ${assignedGroups.map((g) => `<option value="${g.id}" ${String(state.adminPreviewGroupId) === String(g.id) ? "selected" : ""}>${g.name}</option>`).join("")}
        </select>
      </div>
      <div id="previewGroupResult">Выберите группу, чтобы увидеть доступные ей задания.</div>
    </section>
  `;

  const themeSelect = adminView.querySelector("select[name='themeId']");
  const groupSelect = adminView.querySelector("select[name='targetGroupId']");
  const allThemes = [];
  for (const c of courses) {
    const themes = await api(`/api/themes?courseId=${c.id}`);
    for (const t of themes) allThemes.push(t);
  }

  function renderThemeOptionsForGroup() {
    const selectedGroupId = Number(groupSelect.value);
    const selectedGroup = groups.find((g) => g.id === selectedGroupId);
    const filteredThemes = selectedGroup ? allThemes.filter((t) => t.course_id === selectedGroup.course_id) : allThemes;

    themeSelect.innerHTML = `<option value="">Тема</option>${filteredThemes
      .map((t) => `<option value="${t.id}">${t.title}</option>`)
      .join("")}`;
  }

  groupSelect.onchange = renderThemeOptionsForGroup;
  renderThemeOptionsForGroup();

  adminView.querySelector("#createCategoryForm").onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await api("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: fd.get("name") }),
      });
      await renderAdmin();
    } catch (err) {
      alert(err.message);
    }
  };

  adminView.querySelector("#createCourseForm").onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await api("/api/courses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: fd.get("title"),
          description: fd.get("description"),
          existingGroupId: fd.get("existingGroupId"),
          groupName: fd.get("groupName"),
        }),
      });
      await renderAdmin();
    } catch (err) {
      alert(err.message);
    }
  };

  adminView.querySelector("#createThemeForm").onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await api("/api/themes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          courseId: fd.get("courseId"),
          title: fd.get("title"),
          description: fd.get("description"),
        }),
      });
      await renderAdmin();
    } catch (err) {
      alert(err.message);
    }
  };

  adminView.querySelector("#createAssignmentForm").onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await api("/api/assignments", {
        method: "POST",
        body: fd,
      });
      await renderAdmin();
    } catch (err) {
      alert(err.message);
    }
  };

  adminView.querySelectorAll("button[data-action]").forEach((btn) => {
    btn.onclick = async () => {
      const id = btn.dataset.id;
      const action = btn.dataset.action;

      try {
        if (action === "score") {
          const score = Number(document.getElementById(`score-${id}`).value);
          await api(`/api/admin/submissions/${id}/score`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ score }),
          });
        } else {
          await api(`/api/admin/submissions/${id}/reopen`, { method: "POST" });
        }

        await renderAdmin();
      } catch (err) {
        alert(err.message);
      }
    };
  });

  const exportBtn = adminView.querySelector("#exportGradesBtn");
  exportBtn.onclick = async () => {
    try {
      const response = await fetch("/api/admin/export/grades", {
        headers: {
          Authorization: `Bearer ${state.token}`,
        },
      });

      if (!response.ok) {
        let errorMessage = "Ошибка экспорта";
        try {
          const errorBody = await response.json();
          errorMessage = errorBody.error || errorMessage;
        } catch {
          // ignore body parse error
        }
        throw new Error(errorMessage);
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `grades-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert(err.message);
    }
  };

  const previewGroupSelect = adminView.querySelector("#previewGroupSelect");
  const previewGroupResult = adminView.querySelector("#previewGroupResult");

  async function renderGroupPreview(groupId) {
    if (!groupId) {
      previewGroupResult.innerHTML = "Выберите группу, чтобы увидеть доступные ей задания.";
      return;
    }

    try {
      const data = await api(`/api/admin/groups/${groupId}/assignments`);
      const rows = data.assignments;

      if (!rows.length) {
        previewGroupResult.innerHTML = `
          <p><b>Группа:</b> ${data.group.name} (${data.group.course_title})</p>
          <p>Для этой группы пока нет назначенных заданий.</p>
        `;
        return;
      }

      previewGroupResult.innerHTML = `
        <p><b>Группа:</b> ${data.group.name} (${data.group.course_title}), студентов: ${data.group.students_count}</p>
        <table class="responsive-table">
          <thead>
            <tr><th>ID</th><th>Задание</th><th>Тема</th><th>Тип</th><th>Категория</th><th>Дедлайн</th></tr>
          </thead>
          <tbody>
            ${rows
              .map(
                (r) => `<tr>
                  <td data-label="ID">${r.id}</td>
                  <td data-label="Задание">${r.title}</td>
                  <td data-label="Тема">${r.theme_title}</td>
                  <td data-label="Тип">${r.type}</td>
                  <td data-label="Категория">${r.category_name || "-"}</td>
                  <td data-label="Дедлайн">${r.deadline ? new Date(r.deadline).toLocaleString() : "-"}</td>
                </tr>`
              )
              .join("")}
          </tbody>
        </table>
      `;
    } catch (err) {
      previewGroupResult.textContent = err.message;
    }
  }

  previewGroupSelect.onchange = async () => {
    state.adminPreviewGroupId = previewGroupSelect.value;
    localStorage.setItem("adminPreviewGroupId", state.adminPreviewGroupId);
    await renderGroupPreview(state.adminPreviewGroupId);
  };

  if (state.adminPreviewGroupId) {
    await renderGroupPreview(state.adminPreviewGroupId);
  }
}

function answersUi(question) {
  return question.answers
    .map(
      (a, index) =>
        `<label class="answer-option"><input type="checkbox" name="q-${question.id}" value="${a.id}"/> <span>${String.fromCharCode(97 + index)}.</span> ${a.text}</label>`
    )
    .join("");
}

async function renderStudent() {
  const [coursesData, grades] = await Promise.all([api("/api/student/courses"), api("/api/student/grades")]);
  const courses = coursesData.courses || [];
  const { selectedCourse, selectedTheme, selectedAssignment, themeAssignments } = ensureStudentSelection(courses);
  const activeTest = state.studentUi.activeTest;
  const currentTab = state.studentUi.tab;
  const stats = selectedCourse ? courseStats(selectedCourse) : { total: 0, completed: 0, overdue: 0 };

  studentView.innerHTML = `
    <section class="student-shell">
      <header class="student-hero panel">
        <div class="student-hero-copy">
          <p class="student-eyebrow">Личный кабинет студента</p>
          <h3>${selectedCourse ? selectedCourse.title : "Ваши курсы появятся здесь"}</h3>
          <p>${selectedCourse?.description || "Откройте курс, выберите тему в меню и работайте с заданиями в одном экране."}</p>
        </div>

        <div class="student-hero-meta">
          <div class="student-metric">
            <span>Группа</span>
            <strong>${coursesData.groupId || "-"}</strong>
          </div>
          <div class="student-metric">
            <span>Выполнено</span>
            <strong>${stats.completed}/${stats.total}</strong>
          </div>
          <div class="student-metric ${stats.overdue ? "danger" : ""}">
            <span>Просрочено</span>
            <strong>${stats.overdue}</strong>
          </div>
        </div>

        <div class="student-toolbar">
          <div class="student-course-menu">
            ${courses
              .map((course) => {
                const summary = courseStats(course);
                const activeClass = String(course.id) === String(state.studentUi.courseId) ? "active" : "";
                return `<button type="button" class="course-pill ${activeClass}" data-course="${course.id}">
                  <span>${course.title}</span>
                  <small>${summary.completed}/${summary.total}</small>
                </button>`;
              })
              .join("")}
          </div>

          <div class="student-section-tabs">
            <button type="button" class="section-tab ${currentTab === "tasks" ? "active" : ""}" data-tab="tasks">Задания</button>
            <button type="button" class="section-tab ${currentTab === "grades" ? "active" : ""}" data-tab="grades">Оценки</button>
          </div>
        </div>
      </header>

      <div class="student-main-grid">
        <aside class="student-sidebar panel">
          <div class="student-sidebar-head">
            <p class="student-sidebar-label">Темы</p>
            <strong>${selectedCourse ? selectedCourse.themes.length : 0}</strong>
          </div>

          <div class="theme-menu">
            ${(selectedCourse?.themes || [])
              .map((theme) => {
                const activeClass = String(theme.id) === String(state.studentUi.themeId) ? "active" : "";
                return `<button type="button" class="theme-link ${activeClass}" data-theme="${theme.id}">
                  <span>${theme.title}</span>
                  <small>${theme.assignments.length} шт.</small>
                </button>`;
              })
              .join("")}
          </div>

          <div class="student-sidebar-head assignments-head">
            <p class="student-sidebar-label">Лента заданий</p>
            <strong>${themeAssignments.length}</strong>
          </div>

          <div class="assignment-list">
            ${themeAssignments.length
              ? themeAssignments
                  .map((assignment) => {
                    const activeClass = String(assignment.id) === String(state.studentUi.assignmentId) ? "active" : "";
                    return `<button type="button" class="assignment-link ${activeClass}" data-assignment="${assignment.id}">
                      <span class="assignment-link-title">${assignment.title}</span>
                      <span class="assignment-link-meta">
                        <span class="mini-type">${assignment.type}</span>
                        <span class="status ${statusClass(assignment.status)}">${assignment.status}</span>
                      </span>
                    </button>`;
                  })
                  .join("")
              : `<div class="empty-note">В выбранной теме пока нет заданий.</div>`}
          </div>
        </aside>

        <section class="student-stage panel">
          ${
            currentTab === "grades"
              ? `
              <div class="stage-header">
                <div>
                  <p class="student-eyebrow">Успеваемость</p>
                  <h3>История попыток и оценок</h3>
                </div>
              </div>

              <div class="grades-summary">
                <div class="grades-chip">Всего попыток: <strong>${grades.length}</strong></div>
                <div class="grades-chip">Оценено: <strong>${grades.filter((item) => item.score !== null).length}</strong></div>
              </div>

              <table class="responsive-table grades-table">
                <thead><tr><th>Курс</th><th>Задание</th><th>Попытка</th><th>Оценка</th><th>Дата</th></tr></thead>
                <tbody>
                  ${grades
                    .map(
                      (g) => `<tr><td data-label="Курс">${g.course_title}</td><td data-label="Задание">${g.assignment_title}</td><td data-label="Попытка">${g.attempt_no}</td><td data-label="Оценка">${g.score ?? "-"}/${g.max_score}</td><td data-label="Дата">${formatDateTime(g.submitted_at)}</td></tr>`
                    )
                    .join("")}
                </tbody>
              </table>
            `
              : selectedAssignment
                ? `
                <div class="stage-header">
                  <div>
                    <p class="student-eyebrow">${selectedTheme?.title || "Тема"}</p>
                    <h3>${selectedAssignment.title}</h3>
                  </div>
                  <span class="status ${statusClass(selectedAssignment.status)}">${selectedAssignment.status}</span>
                </div>

                <div class="assignment-meta-strip">
                  <div><span>Тип</span><strong>${selectedAssignment.type}</strong></div>
                  <div><span>Категория</span><strong>${selectedAssignment.category_name || "Без категории"}</strong></div>
                  <div><span>Дедлайн</span><strong>${formatDateTime(selectedAssignment.deadline, "Без дедлайна")}</strong></div>
                  <div><span>Макс. балл</span><strong>${selectedAssignment.max_score}</strong></div>
                </div>

                <div class="assignment-copy">
                  <p>${selectedAssignment.description || "Описание пока не добавлено."}</p>
                  ${selectedTheme?.description ? `<p class="theme-footnote">Тема: ${selectedTheme.description}</p>` : ""}
                </div>

                ${
                  activeTest && String(activeTest.assignment.id) === String(selectedAssignment.id)
                    ? `
                    <section class="test-stage">
                      <div class="test-stage-head">
                        <div>
                          <p class="student-eyebrow">Онлайн-тест</p>
                          <h4>${activeTest.assignment.title}</h4>
                        </div>
                        <button type="button" class="secondary" data-close-test="${selectedAssignment.id}">Свернуть</button>
                      </div>

                      <form id="testForm" class="form-grid test-form">
                        ${activeTest.questions
                          .map(
                            (q, index) => `
                            <article class="question-card">
                              <b>${index + 1}. ${q.text}</b>
                              <div class="answer-list">${answersUi(q)}</div>
                            </article>`
                          )
                          .join("")}
                        <button>Отправить тест</button>
                      </form>
                    </section>
                  `
                    : `
                    <div class="assignment-actions-box">
                      ${
                        selectedAssignment.type === "TEST"
                          ? `<button type="button" data-open-test="${selectedAssignment.id}">Открыть тест</button>`
                          : `<label class="upload-box"><span>Загрузить файл ответа</span><input type="file" data-doc="${selectedAssignment.id}" /></label>`
                      }
                    </div>
                  `
                }
              `
                : `
                <div class="empty-stage">
                  <p class="student-eyebrow">Навигация</p>
                  <h3>Выберите тему и задание</h3>
                  <p>Слева доступна лента тем и быстрый переход к заданиям выбранного курса.</p>
                </div>
              `
          }
        </section>
      </div>
    </section>
  `;

  studentView.onclick = async (event) => {
    const courseButton = event.target.closest("[data-course]");
    if (courseButton) {
      state.studentUi.courseId = courseButton.dataset.course;
      state.studentUi.themeId = "";
      state.studentUi.assignmentId = "";
      state.studentUi.activeTest = null;
      await renderStudent();
      return;
    }

    const tabButton = event.target.closest("[data-tab]");
    if (tabButton) {
      state.studentUi.tab = tabButton.dataset.tab;
      state.studentUi.activeTest = null;
      await renderStudent();
      return;
    }

    const themeButton = event.target.closest("[data-theme]");
    if (themeButton) {
      state.studentUi.themeId = themeButton.dataset.theme;
      state.studentUi.assignmentId = "";
      state.studentUi.activeTest = null;
      await renderStudent();
      return;
    }

    const assignmentButton = event.target.closest("[data-assignment]");
    if (assignmentButton) {
      state.studentUi.assignmentId = assignmentButton.dataset.assignment;
      state.studentUi.activeTest = null;
      await renderStudent();
      return;
    }

    const openTestButton = event.target.closest("[data-open-test]");
    if (openTestButton) {
      const assignmentId = openTestButton.dataset.openTest;
      try {
        state.studentUi.activeTest = await api(`/api/tests/${assignmentId}`);
        await renderStudent();
      } catch (err) {
        alert(err.message);
      }
      return;
    }

    const closeTestButton = event.target.closest("[data-close-test]");
    if (closeTestButton) {
      state.studentUi.activeTest = null;
      await renderStudent();
    }
  };

  studentView.onchange = async (event) => {
    const fileInput = event.target.closest("input[data-doc]");
    if (!fileInput) return;

    const assignmentId = fileInput.dataset.doc;
    const file = fileInput.files[0];
    if (!file) return;

    const fd = new FormData();
    fd.append("file", file);

    try {
      await api(`/api/student/assignments/${assignmentId}/upload`, {
        method: "POST",
        body: fd,
      });
      alert("Файл загружен");
      await renderStudent();
    } catch (err) {
      alert(err.message);
    }
  };

  const testForm = studentView.querySelector("#testForm");
  if (testForm && activeTest) {
    testForm.onsubmit = async (e) => {
      e.preventDefault();
      const answers = [];
      for (const q of activeTest.questions) {
        const checked = [...studentView.querySelectorAll(`input[name='q-${q.id}']:checked`)];
        for (const node of checked) {
          answers.push({ questionId: q.id, answerId: Number(node.value) });
        }
      }

      try {
        const result = await api(`/api/student/tests/${activeTest.assignment.id}/submit`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ answers }),
        });

        alert(`Тест отправлен. Балл: ${result.score}`);
        state.studentUi.activeTest = null;
        await renderStudent();
      } catch (err) {
        alert(err.message);
      }
    };
  }
}

async function bootstrap() {
  const isAuthed = Boolean(state.token);

  if (!isAuthed) {
    loginView.classList.remove("hidden");
    appView.classList.add("hidden");
    return;
  }

  try {
    const me = await api("/api/me");
    welcome.textContent = `Здравствуйте, ${me.name}`;
    roleBadge.textContent = me.role;

    loginView.classList.add("hidden");
    appView.classList.remove("hidden");

    if (me.role === "ADMIN") {
      adminView.classList.remove("hidden");
      studentView.classList.add("hidden");
      await renderAdmin();
    } else {
      studentView.classList.remove("hidden");
      adminView.classList.add("hidden");
      await renderStudent();
    }
  } catch (err) {
    clearAuth();
    loginView.classList.remove("hidden");
    appView.classList.add("hidden");
  }
}

loginForm.onsubmit = async (e) => {
  e.preventDefault();
  const loginError = document.getElementById("loginError");
  loginError.textContent = "";

  const email = document.getElementById("email").value;
  const password = document.getElementById("password").value;

  try {
    const data = await api("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    setAuth(data);
    await bootstrap();
  } catch (err) {
    loginError.textContent = err.message;
  }
};

registerForm.onsubmit = async (e) => {
  e.preventDefault();
  const registerError = document.getElementById("registerError");
  registerError.textContent = "";

  const name = document.getElementById("regName").value.trim();
  const email = document.getElementById("regEmail").value.trim();
  const password = document.getElementById("regPassword").value;
  const groupName = document.getElementById("regGroupName").value.trim();

  try {
    const data = await api("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password, groupName }),
    });
    setAuth(data);
    await bootstrap();
  } catch (err) {
    registerError.textContent = err.message;
  }
};

showLoginBtn.onclick = () => showAuthForm("login");
showRegisterBtn.onclick = () => showAuthForm("register");

document.getElementById("logoutBtn").onclick = () => {
  clearAuth();
  state.studentUi = {
    tab: "tasks",
    courseId: "",
    themeId: "",
    assignmentId: "",
    activeTest: null,
  };
  bootstrap();
};

bootstrap();
