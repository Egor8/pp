const API = "/api/tasks";
const PER_PAGE = 10;

const STATUS_LABELS = {
  new: "Новая",
  in_progress: "В работе",
  done: "Выполнена",
};

const CATEGORY_LABELS = {
  work: "Работа",
  personal: "Личное",
  study: "Учёба",
  other: "Другое",
};

let currentPage = 1;
let searchTimeout = null;

const descModal = new bootstrap.Modal(document.getElementById("descModal"));
const taskModal = new bootstrap.Modal(document.getElementById("taskModal"));

function getFilters() {
  const sort = document.getElementById("filterSort").value.split(":");
  return {
    status: document.getElementById("filterStatus").value,
    priority: document.getElementById("filterPriority").value,
    category: document.getElementById("filterCategory").value,
    search: document.getElementById("filterSearch").value.trim(),
    sort_by: sort[0],
    sort_order: sort[1],
    page: currentPage,
    per_page: PER_PAGE,
  };
}

function buildQuery(params) {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== "" && v != null) q.set(k, v);
  });
  return q.toString();
}

function formatDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleDateString("ru-RU");
}

function formatDateTime(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function dueDateClass(dueDateStr) {
  if (!dueDateStr) return "";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(dueDateStr + "T00:00:00");
  const diff = (due - today) / (1000 * 60 * 60 * 24);
  if (diff < 0) return "due-overdue";
  if (diff <= 3) return "due-soon";
  return "";
}

function priorityClass(priority) {
  return `priority-${priority}`;
}

async function loadTasks() {
  const filters = getFilters();
  const url = `${API}?${buildQuery(filters)}`;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error("Ошибка загрузки");
    const data = await res.json();
    renderTable(data.items);
    renderPagination(data.page, data.pages, data.total);
  } catch (e) {
    document.getElementById("tasksBody").innerHTML =
      '<tr><td colspan="8" class="empty-state">Не удалось загрузить задачи</td></tr>';
  }
}

function renderTable(items) {
  const tbody = document.getElementById("tasksBody");
  if (!items.length) {
    tbody.innerHTML =
      '<tr><td colspan="8" class="empty-state">Задачи не найдены</td></tr>';
    return;
  }

  tbody.innerHTML = items
    .map((task) => {
      const isDone = task.status === "done";
      const editDisabled = isDone ? "disabled" : "";
      const dueCls = dueDateClass(task.due_date);
      return `
        <tr class="task-row ${priorityClass(task.priority)}"
            data-id="${task.id}"
            data-title="${escapeAttr(task.title)}"
            data-description="${escapeAttr(task.description || "")}">
          <td>${task.id}</td>
          <td>${escapeHtml(task.title)}</td>
          <td><span class="badge badge-status-${task.status}">${STATUS_LABELS[task.status]}</span></td>
          <td>${task.priority}</td>
          <td>${CATEGORY_LABELS[task.category]}</td>
          <td class="${dueCls}">${formatDate(task.due_date)}</td>
          <td>${formatDateTime(task.created_at)}</td>
          <td onclick="event.stopPropagation()">
            <button class="btn btn-sm btn-outline-primary btn-edit" data-id="${task.id}" ${editDisabled}>Редактировать</button>
            <button class="btn btn-sm btn-outline-danger btn-delete" data-id="${task.id}">Удалить</button>
          </td>
        </tr>`;
    })
    .join("");

  tbody.querySelectorAll(".task-row").forEach((row) => {
    row.addEventListener("click", () => {
      document.getElementById("descModalTitle").textContent =
        row.dataset.title;
      document.getElementById("descModalBody").textContent =
        row.dataset.description || "Описание отсутствует";
      descModal.show();
    });
  });

  tbody.querySelectorAll(".btn-edit").forEach((btn) => {
    btn.addEventListener("click", () => openEditModal(Number(btn.dataset.id)));
  });

  tbody.querySelectorAll(".btn-delete").forEach((btn) => {
    btn.addEventListener("click", () => deleteTask(Number(btn.dataset.id)));
  });
}

function renderPagination(page, pages, total) {
  const ul = document.getElementById("pagination");
  if (pages <= 1) {
    ul.innerHTML = total
      ? `<li class="page-item disabled"><span class="page-link">Всего: ${total}</span></li>`
      : "";
    return;
  }

  let html = "";
  for (let i = 1; i <= pages; i++) {
    const active = i === page ? "active" : "";
    html += `<li class="page-item ${active}">
      <a class="page-link" href="#" data-page="${i}">${i}</a>
    </li>`;
  }
  ul.innerHTML = html;

  ul.querySelectorAll("a[data-page]").forEach((a) => {
    a.addEventListener("click", (e) => {
      e.preventDefault();
      currentPage = Number(a.dataset.page);
      loadTasks();
    });
  });
}

function escapeHtml(text) {
  const d = document.createElement("div");
  d.textContent = text;
  return d.innerHTML;
}

function escapeAttr(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;");
}

function resetForm() {
  document.getElementById("taskForm").reset();
  document.getElementById("taskId").value = "";
  document.getElementById("taskPriority").value = "3";
}

function openCreateModal() {
  resetForm();
  document.getElementById("taskModalTitle").textContent = "Новая задача";
  taskModal.show();
}

async function openEditModal(id) {
  const res = await fetch(`${API}/${id}`);
  if (!res.ok) return;
  const task = await res.json();
  if (task.status === "done") return;

  document.getElementById("taskId").value = task.id;
  document.getElementById("taskTitle").value = task.title;
  document.getElementById("taskDescription").value = task.description || "";
  document.getElementById("taskStatus").value = task.status;
  document.getElementById("taskPriority").value = String(task.priority);
  document.getElementById("taskCategory").value = task.category;
  document.getElementById("taskDueDate").value = task.due_date || "";
  document.getElementById("taskModalTitle").textContent = "Редактировать задачу";
  taskModal.show();
}

async function saveTask() {
  const id = document.getElementById("taskId").value;
  const payload = {
    title: document.getElementById("taskTitle").value.trim(),
    description: document.getElementById("taskDescription").value,
    status: document.getElementById("taskStatus").value,
    priority: Number(document.getElementById("taskPriority").value),
    category: document.getElementById("taskCategory").value,
    due_date: document.getElementById("taskDueDate").value || null,
  };

  if (!payload.title) {
    alert("Укажите название задачи");
    return;
  }

  const url = id ? `${API}/${id}` : API;
  const method = id ? "PUT" : "POST";

  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    alert(err.detail || "Ошибка сохранения");
    return;
  }

  taskModal.hide();
  loadTasks();
}

async function deleteTask(id) {
  if (!confirm("Удалить задачу?")) return;
  const res = await fetch(`${API}/${id}`, { method: "DELETE" });
  if (!res.ok) {
    alert("Ошибка удаления");
    return;
  }
  loadTasks();
}

function onFilterChange() {
  currentPage = 1;
  loadTasks();
}

document.getElementById("filterStatus").addEventListener("change", onFilterChange);
document.getElementById("filterPriority").addEventListener("change", onFilterChange);
document.getElementById("filterCategory").addEventListener("change", onFilterChange);
document.getElementById("filterSort").addEventListener("change", onFilterChange);
document.getElementById("filterSearch").addEventListener("input", () => {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(onFilterChange, 300);
});

document.getElementById("btnNewTask").addEventListener("click", openCreateModal);
document.getElementById("btnSaveTask").addEventListener("click", saveTask);

loadTasks();
