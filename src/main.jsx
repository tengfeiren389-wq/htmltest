import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  AlarmClock,
  Bell,
  BellRing,
  CalendarClock,
  Check,
  Circle,
  ListChecks,
  Moon,
  Plus,
  Search,
  Sun,
  Trash2,
  X
} from 'lucide-react';
import './styles.css';

const STORAGE_KEY = 'todo-reminder-tool:v1';

const initialTodos = [
  {
    id: crypto.randomUUID(),
    title: '整理今天最重要的三件事',
    note: '给每件事设置一个真实可执行的提醒时间。',
    dueAt: toLocalInputValue(addMinutes(new Date(), 45)),
    priority: 'high',
    completed: false,
    notified: false,
    createdAt: Date.now()
  },
  {
    id: crypto.randomUUID(),
    title: '检查未完成事项',
    note: '',
    dueAt: toLocalInputValue(addMinutes(new Date(), 150)),
    priority: 'medium',
    completed: false,
    notified: false,
    createdAt: Date.now()
  }
];

function addMinutes(date, minutes) {
  return new Date(date.getTime() + minutes * 60_000);
}

function toLocalInputValue(date) {
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function readTodos() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : initialTodos;
  } catch {
    return initialTodos;
  }
}

function App() {
  const [todos, setTodos] = useState(readTodos);
  const [form, setForm] = useState({
    title: '',
    note: '',
    dueAt: toLocalInputValue(addMinutes(new Date(), 60)),
    priority: 'medium'
  });
  const [filter, setFilter] = useState('active');
  const [query, setQuery] = useState('');
  const [theme, setTheme] = useState('light');
  const [permission, setPermission] = useState(
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission
  );

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
  }, [todos]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = Date.now();
      setTodos((currentTodos) =>
        currentTodos.map((todo) => {
          const isDue = todo.dueAt && new Date(todo.dueAt).getTime() <= now;
          if (!todo.completed && !todo.notified && isDue) {
            sendReminder(todo);
            return { ...todo, notified: true };
          }
          return todo;
        })
      );
    }, 15_000);

    return () => window.clearInterval(timer);
  }, [permission]);

  function sendReminder(todo) {
    if (permission === 'granted') {
      new Notification('待办提醒', {
        body: todo.title,
        tag: todo.id
      });
    }
  }

  async function requestNotificationPermission() {
    if (typeof Notification === 'undefined') {
      setPermission('unsupported');
      return;
    }

    const result = await Notification.requestPermission();
    setPermission(result);
  }

  function addTodo(event) {
    event.preventDefault();
    const title = form.title.trim();
    if (!title) return;

    setTodos((currentTodos) => [
      {
        id: crypto.randomUUID(),
        title,
        note: form.note.trim(),
        dueAt: form.dueAt,
        priority: form.priority,
        completed: false,
        notified: false,
        createdAt: Date.now()
      },
      ...currentTodos
    ]);

    setForm({
      title: '',
      note: '',
      dueAt: toLocalInputValue(addMinutes(new Date(), 60)),
      priority: 'medium'
    });
  }

  function toggleTodo(id) {
    setTodos((currentTodos) =>
      currentTodos.map((todo) =>
        todo.id === id ? { ...todo, completed: !todo.completed } : todo
      )
    );
  }

  function removeTodo(id) {
    setTodos((currentTodos) => currentTodos.filter((todo) => todo.id !== id));
  }

  function clearCompleted() {
    setTodos((currentTodos) => currentTodos.filter((todo) => !todo.completed));
  }

  const visibleTodos = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return todos
      .filter((todo) => {
        if (filter === 'active') return !todo.completed;
        if (filter === 'done') return todo.completed;
        if (filter === 'overdue') {
          return !todo.completed && todo.dueAt && new Date(todo.dueAt) < new Date();
        }
        return true;
      })
      .filter((todo) => {
        if (!normalizedQuery) return true;
        return `${todo.title} ${todo.note}`.toLowerCase().includes(normalizedQuery);
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return new Date(a.dueAt || 0) - new Date(b.dueAt || 0);
      });
  }, [todos, filter, query]);

  const stats = useMemo(() => {
    const active = todos.filter((todo) => !todo.completed).length;
    const overdue = todos.filter(
      (todo) => !todo.completed && todo.dueAt && new Date(todo.dueAt) < new Date()
    ).length;
    const next = todos
      .filter((todo) => !todo.completed && todo.dueAt)
      .sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt))[0];

    return { active, overdue, done: todos.length - active, next };
  }, [todos]);

  return (
    <main className="app-shell">
      <section className="workspace">
        <header className="topbar">
          <div>
            <p className="eyebrow">Todo Reminder</p>
            <h1>待办事项提醒工具</h1>
          </div>
          <div className="topbar-actions">
            <button
              className="icon-button"
              type="button"
              aria-label="切换主题"
              title="切换主题"
              onClick={() => setTheme((current) => (current === 'light' ? 'dark' : 'light'))}
            >
              {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
            </button>
            <button
              className="notify-button"
              type="button"
              onClick={requestNotificationPermission}
              disabled={permission === 'unsupported'}
              title="开启浏览器通知"
            >
              {permission === 'granted' ? <BellRing size={18} /> : <Bell size={18} />}
              <span>{notificationLabel(permission)}</span>
            </button>
          </div>
        </header>

        <section className="summary-grid" aria-label="待办概览">
          <StatCard icon={<ListChecks size={18} />} label="进行中" value={stats.active} />
          <StatCard icon={<AlarmClock size={18} />} label="已逾期" value={stats.overdue} tone="urgent" />
          <StatCard icon={<Check size={18} />} label="已完成" value={stats.done} />
          <article className="next-card">
            <CalendarClock size={18} />
            <div>
              <span>下一项</span>
              <strong>{stats.next ? formatDateTime(stats.next.dueAt) : '暂无提醒'}</strong>
            </div>
          </article>
        </section>

        <section className="content-grid">
          <form className="composer" onSubmit={addTodo}>
            <div className="section-heading">
              <h2>新增待办</h2>
              <Plus size={20} />
            </div>

            <label>
              <span>事项</span>
              <input
                value={form.title}
                onChange={(event) => setForm({ ...form, title: event.target.value })}
                placeholder="例如：16:30 回访客户"
              />
            </label>

            <label>
              <span>备注</span>
              <textarea
                value={form.note}
                onChange={(event) => setForm({ ...form, note: event.target.value })}
                placeholder="补充地点、材料或上下文"
                rows="4"
              />
            </label>

            <label>
              <span>提醒时间</span>
              <input
                type="datetime-local"
                value={form.dueAt}
                onChange={(event) => setForm({ ...form, dueAt: event.target.value })}
              />
            </label>

            <div className="priority-group" role="radiogroup" aria-label="优先级">
              {['low', 'medium', 'high'].map((priority) => (
                <button
                  key={priority}
                  className={form.priority === priority ? 'selected' : ''}
                  type="button"
                  onClick={() => setForm({ ...form, priority })}
                  aria-pressed={form.priority === priority}
                >
                  <span className={`dot ${priority}`} />
                  {priorityText(priority)}
                </button>
              ))}
            </div>

            <button className="primary-button" type="submit">
              <Plus size={18} />
              添加提醒
            </button>
          </form>

          <section className="task-panel">
            <div className="toolbar">
              <div className="search-box">
                <Search size={18} />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="搜索待办"
                  aria-label="搜索待办"
                />
                {query && (
                  <button
                    className="clear-search"
                    type="button"
                    aria-label="清空搜索"
                    title="清空搜索"
                    onClick={() => setQuery('')}
                  >
                    <X size={16} />
                  </button>
                )}
              </div>

              <div className="filter-tabs" aria-label="筛选待办">
                {[
                  ['active', '未完成'],
                  ['overdue', '逾期'],
                  ['done', '已完成'],
                  ['all', '全部']
                ].map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={filter === key ? 'active' : ''}
                    onClick={() => setFilter(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="task-list">
              {visibleTodos.length > 0 ? (
                visibleTodos.map((todo) => (
                  <TodoItem
                    key={todo.id}
                    todo={todo}
                    onToggle={() => toggleTodo(todo.id)}
                    onRemove={() => removeTodo(todo.id)}
                  />
                ))
              ) : (
                <div className="empty-state">
                  <ListChecks size={32} />
                  <p>当前没有匹配的待办</p>
                </div>
              )}
            </div>

            <footer className="panel-footer">
              <span>共 {todos.length} 项</span>
              <button type="button" onClick={clearCompleted} disabled={!stats.done}>
                清除已完成
              </button>
            </footer>
          </section>
        </section>
      </section>
    </main>
  );
}

function StatCard({ icon, label, value, tone = 'default' }) {
  return (
    <article className={`stat-card ${tone}`}>
      {icon}
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
    </article>
  );
}

function TodoItem({ todo, onToggle, onRemove }) {
  const overdue = !todo.completed && todo.dueAt && new Date(todo.dueAt) < new Date();

  return (
    <article className={`todo-item ${todo.completed ? 'completed' : ''} ${overdue ? 'overdue' : ''}`}>
      <button
        className="check-button"
        type="button"
        onClick={onToggle}
        aria-label={todo.completed ? '标记为未完成' : '标记为已完成'}
        title={todo.completed ? '标记为未完成' : '标记为已完成'}
      >
        {todo.completed ? <Check size={18} /> : <Circle size={18} />}
      </button>

      <div className="todo-body">
        <div className="todo-title-row">
          <h3>{todo.title}</h3>
          <span className={`priority-pill ${todo.priority}`}>{priorityText(todo.priority)}</span>
        </div>
        {todo.note && <p>{todo.note}</p>}
        <div className="todo-meta">
          <CalendarClock size={15} />
          <span>{todo.dueAt ? formatDateTime(todo.dueAt) : '未设置提醒'}</span>
          {overdue && <strong>已逾期</strong>}
        </div>
      </div>

      <button
        className="icon-button danger"
        type="button"
        onClick={onRemove}
        aria-label="删除待办"
        title="删除待办"
      >
        <Trash2 size={18} />
      </button>
    </article>
  );
}

function priorityText(priority) {
  return {
    low: '低',
    medium: '中',
    high: '高'
  }[priority];
}

function notificationLabel(status) {
  return {
    granted: '通知已开启',
    denied: '通知被拒绝',
    default: '开启通知',
    unsupported: '不支持通知'
  }[status];
}

function formatDateTime(value) {
  if (!value) return '';
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  }).format(new Date(value));
}

createRoot(document.getElementById('root')).render(<App />);
