const state = {
  token: localStorage.getItem("token") || "",
  role: localStorage.getItem("role") || "",
  name: localStorage.getItem("name") || "",
  adminPreviewGroupId: localStorage.getItem("adminPreviewGroupId") || "",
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

function answersUi(question, i) {
  return question.answers
    .map(
      (a) => `<label><input type="checkbox" name="q-${question.id}" value="${a.id}"/> ${String.fromCharCode(97 + i)}. ${a.text}</label>`
    )
    .join("<br />");
}

async function renderStudent() {
  const [coursesData, grades] = await Promise.all([api("/api/student/courses"), api("/api/student/grades")]);

  studentView.innerHTML = `
    <section class="panel card">
      <h3>Мои курсы</h3>
      <div><b>Группа:</b> ${coursesData.groupId}</div>
      ${coursesData.courses
        .map(
          (course) => `
          <article class="panel card">
            <h4>${course.title}</h4>
            <p>${course.description || ""}</p>
            ${course.themes
              .map(
                (theme) => `
                <div class="panel card">
                  <h5>${theme.title}</h5>
                  <p>${theme.description || ""}</p>
                  <table class="responsive-table">
                    <thead><tr><th>Задание</th><th>Тип</th><th>Категория</th><th>Дедлайн</th><th>Статус</th><th>Действие</th></tr></thead>
                    <tbody>
                      ${theme.assignments
                        .map(
                          (a) => `
                            <tr>
                              <td data-label="Задание">${a.title}</td>
                              <td data-label="Тип">${a.type}</td>
                              <td data-label="Категория">${a.category_name || "-"}</td>
                              <td data-label="Дедлайн">${a.deadline ? new Date(a.deadline).toLocaleString() : "-"}</td>
                              <td data-label="Статус"><span class="status ${statusClass(a.status)}">${a.status}</span></td>
                              <td data-label="Действие">
                                ${a.type === "TEST" ? `<button data-test="${a.id}">Пройти тест</button>` : `<label><input type="file" data-doc="${a.id}" />` + `<span> Загрузить</span></label>`}
                              </td>
                            </tr>`
                        )
                        .join("")}
                    </tbody>
                  </table>
                </div>`
              )
              .join("")}
          </article>`
        )
        .join("")}
    </section>

    <section class="panel card">
      <h3>Мои оценки</h3>
      <table class="responsive-table">
        <thead><tr><th>Курс</th><th>Задание</th><th>Попытка</th><th>Оценка</th><th>Дата</th></tr></thead>
        <tbody>
          ${grades
            .map(
              (g) => `<tr><td data-label="Курс">${g.course_title}</td><td data-label="Задание">${g.assignment_title}</td><td data-label="Попытка">${g.attempt_no}</td><td data-label="Оценка">${g.score ?? "-"}/${g.max_score}</td><td data-label="Дата">${new Date(g.submitted_at).toLocaleString()}</td></tr>`
            )
            .join("")}
        </tbody>
      </table>
    </section>

    <section id="testBlock" class="panel card hidden"></section>
  `;

  studentView.querySelectorAll("button[data-test]").forEach((btn) => {
    btn.onclick = async () => {
      const assignmentId = btn.dataset.test;
      try {
        const test = await api(`/api/tests/${assignmentId}`);
        const block = document.getElementById("testBlock");
        block.classList.remove("hidden");
        block.innerHTML = `
          <h3>Тест: ${test.assignment.title}</h3>
          <form id="testForm" class="form-grid">
            ${test.questions
              .map(
                (q, i) => `
                <div>
                  <b>${i + 1}. ${q.text}</b>
                  <div>${answersUi(q, i)}</div>
                </div>`
              )
              .join("")}
            <button>Отправить тест</button>
          </form>
        `;

        block.querySelector("#testForm").onsubmit = async (e) => {
          e.preventDefault();
          const answers = [];
          for (const q of test.questions) {
            const checked = [...block.querySelectorAll(`input[name='q-${q.id}']:checked`)];
            for (const node of checked) {
              answers.push({ questionId: q.id, answerId: Number(node.value) });
            }
          }

          const result = await api(`/api/student/tests/${assignmentId}/submit`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ answers }),
          });

          alert(`Тест отправлен. Балл: ${result.score}`);
          await renderStudent();
        };
      } catch (err) {
        alert(err.message);
      }
    };
  });

  studentView.querySelectorAll("input[data-doc]").forEach((fileInput) => {
    fileInput.onchange = async () => {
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
  });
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
  bootstrap();
};

bootstrap();
