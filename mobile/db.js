import * as SQLite from "expo-sqlite";

let database = null;

const SAMPLE = [
  {
    title: "Подготовить отчёт",
    description: "Собрать данные по отделу.",
    status: "in_progress",
    priority: 5,
    category: "work",
    due_date: null,
    days_ago: 2,
  },
  {
    title: "Документация API",
    description: "Описать эндпоинты.",
    status: "new",
    priority: 3,
    category: "work",
    due_date: null,
    days_ago: 1,
  },
  {
    title: "Курс Python",
    description: "Модуль по мобильной разработке.",
    status: "new",
    priority: 2,
    category: "study",
    due_date: null,
    days_ago: 0,
  },
];

async function seed(db) {
  const now = Date.now();
  for (let i = 0; i < SAMPLE.length; i++) {
    const s = SAMPLE[i];
    const created = new Date(now - (s.days_ago || 0) * 86400000).toISOString();
    await db.runAsync(
      `INSERT INTO tasks (title, description, status, priority, category, due_date, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [s.title, s.description, s.status, s.priority, s.category, s.due_date, created]
    );
  }
}

async function initDb(db) {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'new',
      priority INTEGER NOT NULL DEFAULT 3,
      category TEXT NOT NULL DEFAULT 'work',
      due_date TEXT,
      created_at TEXT NOT NULL
    );
  `);
  const row = await db.getFirstAsync("SELECT COUNT(*) AS c FROM tasks");
  if (row.c === 0) {
    await seed(db);
  }
}

export async function getDatabase() {
  if (!database) {
    database = await SQLite.openDatabaseAsync("taskmanager.db");
    await initDb(database);
  }
  return database;
}

export async function listTasks({ status, priority, search } = {}) {
  const db = await getDatabase();
  let sql = "SELECT * FROM tasks WHERE 1=1";
  const params = [];
  if (status) {
    sql += " AND status = ?";
    params.push(status);
  }
  if (priority) {
    sql += " AND priority = ?";
    params.push(Number(priority));
  }
  if (search && search.trim()) {
    sql += " AND LOWER(title) LIKE ?";
    params.push(`%${search.trim().toLowerCase()}%`);
  }
  sql += " ORDER BY datetime(created_at) DESC";
  return db.getAllAsync(sql, params);
}

export async function getTask(id) {
  const db = await getDatabase();
  return db.getFirstAsync("SELECT * FROM tasks WHERE id = ?", [id]);
}

export async function createTask(task) {
  const db = await getDatabase();
  const created = new Date().toISOString();
  const result = await db.runAsync(
    `INSERT INTO tasks (title, description, status, priority, category, due_date, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      task.title,
      task.description || "",
      task.status,
      task.priority,
      task.category,
      task.due_date || null,
      created,
    ]
  );
  return result.lastInsertRowId;
}

export async function updateTask(id, task) {
  const db = await getDatabase();
  await db.runAsync(
    `UPDATE tasks SET title=?, description=?, status=?, priority=?, category=?, due_date=?
     WHERE id=?`,
    [
      task.title,
      task.description || "",
      task.status,
      task.priority,
      task.category,
      task.due_date || null,
      id,
    ]
  );
}

export async function deleteTask(id) {
  const db = await getDatabase();
  await db.runAsync("DELETE FROM tasks WHERE id = ?", [id]);
}
