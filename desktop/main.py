"""
Десктоп-клиент TaskManager для сотрудников предприятия.
Подключается к REST API сервера.
"""
import calendar
import os
import tkinter as tk
from datetime import date, datetime
from tkinter import messagebox, ttk

import requests

API_BASE = os.getenv("TASK_API", "http://127.0.0.1:8000/api/tasks")

STATUS_LABELS = {"new": "Новая", "in_progress": "В работе", "done": "Выполнена"}
STATUS_BY_LABEL = {v: k for k, v in STATUS_LABELS.items()}
CATEGORY_LABELS = {
    "work": "Работа",
    "personal": "Личное",
    "study": "Учёба",
    "other": "Другое",
}
CATEGORY_BY_LABEL = {v: k for k, v in CATEGORY_LABELS.items()}
PRIORITY_LABELS = {
    "1": "1 — низкий",
    "2": "2",
    "3": "3",
    "4": "4",
    "5": "5 — высокий",
}
PRIORITY_BY_LABEL = {v: k for k, v in PRIORITY_LABELS.items()}


class DatePickerDialog(tk.Toplevel):
    """Всплывающий календарь для выбора срока."""

    WEEKDAYS = ("Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс")

    def __init__(self, parent, initial=None, on_select=None):
        super().__init__(parent)
        self.title("Выбор даты")
        self.resizable(False, False)
        self.transient(parent)
        self.grab_set()
        self.on_select = on_select

        today = date.today()
        if initial:
            try:
                picked = datetime.strptime(initial, "%Y-%m-%d").date()
            except ValueError:
                picked = today
        else:
            picked = today
        self.year = picked.year
        self.month = picked.month

        nav = ttk.Frame(self, padding=8)
        nav.pack(fill=tk.X)
        ttk.Button(nav, text="◀", width=3, command=self._prev_month).pack(side=tk.LEFT)
        self.month_label = ttk.Label(nav, width=18, anchor=tk.CENTER)
        self.month_label.pack(side=tk.LEFT, expand=True)
        ttk.Button(nav, text="▶", width=3, command=self._next_month).pack(side=tk.RIGHT)

        self.days_frame = ttk.Frame(self, padding=(8, 0, 8, 8))
        self.days_frame.pack()
        self._render_days()

    def _month_title(self):
        names = (
            "Январь",
            "Февраль",
            "Март",
            "Апрель",
            "Май",
            "Июнь",
            "Июль",
            "Август",
            "Сентябрь",
            "Октябрь",
            "Ноябрь",
            "Декабрь",
        )
        return f"{names[self.month - 1]} {self.year}"

    def _prev_month(self):
        if self.month == 1:
            self.month, self.year = 12, self.year - 1
        else:
            self.month -= 1
        self._render_days()

    def _next_month(self):
        if self.month == 12:
            self.month, self.year = 1, self.year + 1
        else:
            self.month += 1
        self._render_days()

    def _pick(self, day):
        if self.on_select:
            self.on_select(date(self.year, self.month, day).strftime("%Y-%m-%d"))
        self.destroy()

    def _render_days(self):
        for w in self.days_frame.winfo_children():
            w.destroy()
        self.month_label.config(text=self._month_title())

        for col, name in enumerate(self.WEEKDAYS):
            ttk.Label(self.days_frame, text=name, width=4, anchor=tk.CENTER).grid(
                row=0, column=col, padx=1, pady=1
            )

        row = 1
        for week in calendar.monthcalendar(self.year, self.month):
            for col, day in enumerate(week):
                if day == 0:
                    ttk.Label(self.days_frame, text="", width=4).grid(
                        row=row, column=col, padx=1, pady=1
                    )
                else:
                    ttk.Button(
                        self.days_frame,
                        text=str(day),
                        width=4,
                        command=lambda d=day: self._pick(d),
                    ).grid(row=row, column=col, padx=1, pady=1)
            row += 1


class TaskManagerApp(tk.Tk):
    def __init__(self):
        super().__init__()
        self.title("TaskManager Desktop — Предприятие")
        self.geometry("1100x650")
        self.page = 1
        self._build_ui()
        self.load_tasks()

    def _build_ui(self):
        filt = ttk.LabelFrame(self, text="Фильтры", padding=8)
        filt.pack(fill=tk.X, padx=8, pady=8)

        ttk.Label(filt, text="Статус").grid(row=0, column=0, padx=4)
        self.status_var = tk.StringVar()
        ttk.Combobox(
            filt,
            textvariable=self.status_var,
            values=["", "new", "in_progress", "done"],
            width=14,
        ).grid(row=0, column=1, padx=4)

        ttk.Label(filt, text="Приоритет").grid(row=0, column=2, padx=4)
        self.priority_var = tk.StringVar()
        ttk.Combobox(
            filt, textvariable=self.priority_var, values=["", "1", "2", "3", "4", "5"], width=6
        ).grid(row=0, column=3, padx=4)

        ttk.Label(filt, text="Поиск").grid(row=0, column=4, padx=4)
        self.search_var = tk.StringVar()
        ent = ttk.Entry(filt, textvariable=self.search_var, width=24)
        ent.grid(row=0, column=5, padx=4)
        ent.bind("<KeyRelease>", lambda _: self.after(300, self._on_filter))

        ttk.Button(filt, text="Применить", command=self._on_filter).grid(row=0, column=6, padx=8)
        ttk.Button(filt, text="+ Новая", command=self._create_task).grid(row=0, column=7, padx=4)

        cols = ("id", "title", "status", "priority", "category", "due_date", "created_at")
        self.tree = ttk.Treeview(self, columns=cols, show="headings", height=18)
        headers = {
            "id": "ID",
            "title": "Название",
            "status": "Статус",
            "priority": "Приоритет",
            "category": "Категория",
            "due_date": "Срок",
            "created_at": "Создана",
        }
        for c in cols:
            self.tree.heading(c, text=headers[c])
            self.tree.column(c, width=120 if c != "title" else 260)
        self.tree.pack(fill=tk.BOTH, expand=True, padx=8, pady=4)
        self.tree.bind("<Double-1>", self._show_description)

        btn_frame = ttk.Frame(self)
        btn_frame.pack(fill=tk.X, padx=8, pady=8)
        ttk.Button(btn_frame, text="Редактировать", command=self._edit_task).pack(side=tk.LEFT, padx=4)
        ttk.Button(btn_frame, text="Удалить", command=self._delete_task).pack(side=tk.LEFT, padx=4)
        ttk.Button(btn_frame, text="◀", command=lambda: self._change_page(-1)).pack(side=tk.RIGHT, padx=2)
        self.page_label = ttk.Label(btn_frame, text="Стр. 1")
        self.page_label.pack(side=tk.RIGHT, padx=4)
        ttk.Button(btn_frame, text="▶", command=lambda: self._change_page(1)).pack(side=tk.RIGHT, padx=2)

        self.status_var.trace_add("write", lambda *_: self._on_filter())
        self.priority_var.trace_add("write", lambda *_: self._on_filter())

    def _params(self):
        p = {"page": self.page, "per_page": 10, "sort_by": "created_at", "sort_order": "desc"}
        if self.status_var.get():
            p["status"] = self.status_var.get()
        if self.priority_var.get():
            p["priority"] = self.priority_var.get()
        if self.search_var.get().strip():
            p["search"] = self.search_var.get().strip()
        return p

    def _on_filter(self):
        self.page = 1
        self.load_tasks()

    def _change_page(self, delta):
        self.page = max(1, self.page + delta)
        self.load_tasks()

    def load_tasks(self):
        try:
            r = requests.get(API_BASE, params=self._params(), timeout=5)
            r.raise_for_status()
            data = r.json()
        except requests.RequestException as e:
            messagebox.showerror("Ошибка", f"Не удалось подключиться к серверу:\n{e}")
            return

        self.tree.delete(*self.tree.get_children())
        for t in data["items"]:
            tag = f"p{t['priority']}"
            self.tree.insert(
                "",
                tk.END,
                iid=str(t["id"]),
                tags=(tag,),
                values=(
                    t["id"],
                    t["title"],
                    STATUS_LABELS.get(t["status"], t["status"]),
                    t["priority"],
                    CATEGORY_LABELS.get(t["category"], t["category"]),
                    t.get("due_date") or "—",
                    (t.get("created_at") or "")[:16].replace("T", " "),
                ),
            )
        self.tree.tag_configure("p1", background="#d4edda")
        self.tree.tag_configure("p2", background="#d4edda")
        self.tree.tag_configure("p3", background="#fff3cd")
        self.tree.tag_configure("p4", background="#f8d7da")
        self.tree.tag_configure("p5", background="#f8d7da")
        self.page_label.config(text=f"Стр. {data['page']} / {data['pages']} (всего {data['total']})")

    def _selected_id(self):
        sel = self.tree.selection()
        if not sel:
            messagebox.showinfo("Подсказка", "Выберите задачу в таблице")
            return None
        return int(sel[0])

    def _show_description(self, _event=None):
        tid = self._selected_id()
        if not tid:
            return
        try:
            r = requests.get(f"{API_BASE}/{tid}", timeout=5)
            r.raise_for_status()
            t = r.json()
        except requests.RequestException:
            return
        messagebox.showinfo(t["title"], t.get("description") or "Описание отсутствует")

    def _task_dialog(self, task=None):
        win = tk.Toplevel(self)
        win.title("Новая задача" if not task else "Редактирование задачи")
        win.grab_set()
        pad = {"padx": 8, "pady": 4}
        row = 0

        ttk.Label(win, text="Название *").grid(row=row, column=0, sticky=tk.W, **pad)
        title_entry = ttk.Entry(win, width=42)
        title_entry.grid(row=row, column=1, columnspan=2, sticky=tk.EW, **pad)
        row += 1

        ttk.Label(win, text="Описание").grid(row=row, column=0, sticky=tk.NW, **pad)
        desc_text = tk.Text(win, width=40, height=4, wrap=tk.WORD)
        desc_text.grid(row=row, column=1, columnspan=2, sticky=tk.EW, **pad)
        row += 1

        ttk.Label(win, text="Статус").grid(row=row, column=0, sticky=tk.W, **pad)
        status_var = tk.StringVar(value=STATUS_LABELS["new"])
        status_cb = ttk.Combobox(
            win,
            textvariable=status_var,
            values=list(STATUS_LABELS.values()),
            state="readonly",
            width=38,
        )
        status_cb.grid(row=row, column=1, columnspan=2, sticky=tk.EW, **pad)
        row += 1

        ttk.Label(win, text="Приоритет").grid(row=row, column=0, sticky=tk.W, **pad)
        priority_var = tk.StringVar(value=PRIORITY_LABELS["3"])
        priority_cb = ttk.Combobox(
            win,
            textvariable=priority_var,
            values=list(PRIORITY_LABELS.values()),
            state="readonly",
            width=38,
        )
        priority_cb.grid(row=row, column=1, columnspan=2, sticky=tk.EW, **pad)
        row += 1

        ttk.Label(win, text="Категория").grid(row=row, column=0, sticky=tk.W, **pad)
        category_var = tk.StringVar(value=CATEGORY_LABELS["work"])
        category_cb = ttk.Combobox(
            win,
            textvariable=category_var,
            values=list(CATEGORY_LABELS.values()),
            state="readonly",
            width=38,
        )
        category_cb.grid(row=row, column=1, columnspan=2, sticky=tk.EW, **pad)
        row += 1

        ttk.Label(win, text="Срок выполнения").grid(row=row, column=0, sticky=tk.W, **pad)
        due_var = tk.StringVar()
        due_entry = ttk.Entry(win, textvariable=due_var, width=28, state="readonly")
        due_entry.grid(row=row, column=1, sticky=tk.W, **pad)

        def open_calendar(_event=None):
            DatePickerDialog(
                win,
                initial=due_var.get() or None,
                on_select=due_var.set,
            )

        due_entry.bind("<Button-1>", open_calendar)

        due_btns = ttk.Frame(win)
        due_btns.grid(row=row, column=2, sticky=tk.W, **pad)
        ttk.Button(due_btns, text="Календарь", command=open_calendar).pack(side=tk.LEFT, padx=(0, 4))
        ttk.Button(due_btns, text="Очистить", command=lambda: due_var.set("")).pack(side=tk.LEFT)
        row += 1

        if task:
            title_entry.insert(0, task.get("title") or "")
            desc_text.insert("1.0", task.get("description") or "")
            status_var.set(STATUS_LABELS.get(task.get("status"), STATUS_LABELS["new"]))
            priority_var.set(
                PRIORITY_LABELS.get(str(task.get("priority", 3)), PRIORITY_LABELS["3"])
            )
            category_var.set(
                CATEGORY_LABELS.get(task.get("category"), CATEGORY_LABELS["work"])
            )
            if task.get("due_date"):
                due_var.set(task["due_date"])

        def save():
            title = title_entry.get().strip()
            if not title:
                messagebox.showwarning("Ошибка", "Укажите название")
                return
            due = due_var.get().strip()
            payload = {
                "title": title,
                "description": desc_text.get("1.0", tk.END).strip(),
                "status": STATUS_BY_LABEL.get(status_var.get(), "new"),
                "priority": int(PRIORITY_BY_LABEL.get(priority_var.get(), "3")),
                "category": CATEGORY_BY_LABEL.get(category_var.get(), "work"),
                "due_date": due or None,
            }
            try:
                if task:
                    res = requests.put(f"{API_BASE}/{task['id']}", json=payload, timeout=5)
                else:
                    res = requests.post(API_BASE, json=payload, timeout=5)
                res.raise_for_status()
            except requests.HTTPError as err:
                detail = err.response.json().get("detail", str(err)) if err.response else str(err)
                messagebox.showerror("Ошибка", detail)
                return
            except requests.RequestException as e:
                messagebox.showerror("Ошибка", str(e))
                return
            win.destroy()
            self.load_tasks()

        ttk.Button(win, text="Сохранить", command=save).grid(row=row, column=1, sticky=tk.E, pady=12)
        ttk.Button(win, text="Отмена", command=win.destroy).grid(
            row=row, column=2, sticky=tk.W, pady=12, padx=8
        )

    def _create_task(self):
        self._task_dialog()

    def _edit_task(self):
        tid = self._selected_id()
        if not tid:
            return
        try:
            r = requests.get(f"{API_BASE}/{tid}", timeout=5)
            r.raise_for_status()
            task = r.json()
        except requests.RequestException as e:
            messagebox.showerror("Ошибка", str(e))
            return
        if task["status"] == "done":
            messagebox.showwarning("Запрещено", "Задачу со статусом «Выполнена» нельзя редактировать")
            return
        self._task_dialog(task)

    def _delete_task(self):
        tid = self._selected_id()
        if not tid:
            return
        if not messagebox.askyesno("Подтверждение", "Удалить задачу?"):
            return
        try:
            requests.delete(f"{API_BASE}/{tid}", timeout=5).raise_for_status()
        except requests.RequestException as e:
            messagebox.showerror("Ошибка", str(e))
            return
        self.load_tasks()


if __name__ == "__main__":
    app = TaskManagerApp()
    app.mainloop()
