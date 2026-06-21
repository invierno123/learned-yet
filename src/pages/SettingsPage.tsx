import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'
import { fetchMakeupCost, saveMakeupCost } from '../lib/settings'
import { STREAK_MILESTONES } from '../lib/date'
import { BottomNav } from '../components/BottomNav'
import { Modal } from '../components/Modal'
import type { DailyTask } from '../types'

const DIFFICULTIES = [
  { points: 5, label: '轻量任务' },
  { points: 10, label: '标准任务' },
  { points: 20, label: '高难度' },
]

const PRESET_POINTS = [5, 10, 20]

function diffLabel(points: number): string {
  return DIFFICULTIES.find((d) => d.points === points)?.label ?? '自定义任务'
}

function PointsPicker({
  value,
  onChange,
}: {
  value: number
  onChange: (p: number) => void
}) {
  return (
    <div className="flex gap-2">
      {PRESET_POINTS.map((p) => (
        <button
          key={p}
          type="button"
          onClick={() => onChange(p)}
          className={`flex-1 rounded-xl py-2.5 text-sm font-medium transition ${
            value === p
              ? 'bg-brand-500 text-white shadow shadow-brand-300/50'
              : 'bg-sand-100 text-ink-500 hover:bg-sand-200'
          }`}
        >
          {p} 分
        </button>
      ))}
      <div
        className={`flex items-center gap-1 rounded-xl border px-2.5 transition ${
          PRESET_POINTS.includes(value)
            ? 'border-sand-200 bg-white'
            : 'border-brand-400 bg-white ring-2 ring-brand-200'
        }`}
      >
        <input
          type="number"
          min={1}
          max={999}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-12 bg-transparent text-center text-sm outline-none"
          aria-label="自定义分值"
        />
        <span className="text-xs text-ink-400">分</span>
      </div>
    </div>
  )
}

export function SettingsPage() {
  const { user, signOut } = useAuth()

  const [tasks, setTasks] = useState<DailyTask[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<number | 'all'>('all')

  // 新建弹框
  const [showCreate, setShowCreate] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newPoints, setNewPoints] = useState(10)
  const [adding, setAdding] = useState(false)

  // 编辑弹框
  const [editing, setEditing] = useState<DailyTask | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editPoints, setEditPoints] = useState(10)
  const [saving, setSaving] = useState(false)

  const [deletingId, setDeletingId] = useState<string | null>(null)

  // 补卡消耗设置
  const [makeupCost, setMakeupCost] = useState(20)
  const [savingCost, setSavingCost] = useState(false)
  const [costSaved, setCostSaved] = useState(false)

  const fetchTasks = useCallback(async () => {
    setLoading(true)
    const { data } = await supabase
      .from('daily_tasks')
      .select('*')
      .order('created_at', { ascending: true })
    if (data) setTasks(data as DailyTask[])
    setLoading(false)
  }, [])

  useEffect(() => {
    if (!user) return
    void fetchTasks()
    void fetchMakeupCost().then(setMakeupCost)
  }, [user, fetchTasks])

  const handleSaveCost = async () => {
    if (!user) return
    setSavingCost(true)
    setCostSaved(false)
    const { error } = await saveMakeupCost(user.id, makeupCost)
    if (!error) {
      setCostSaved(true)
      setTimeout(() => setCostSaved(false), 2000)
    }
    setSavingCost(false)
  }

  const openCreate = () => {
    setNewTitle('')
    setNewPoints(10)
    setShowCreate(true)
  }

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault()
    if (!newTitle.trim() || !user) return
    setAdding(true)
    const { error } = await supabase.from('daily_tasks').insert({
      user_id: user.id,
      title: newTitle.trim(),
      points: newPoints,
    })
    if (!error) {
      setShowCreate(false)
      await fetchTasks()
    }
    setAdding(false)
  }

  const openEdit = (task: DailyTask) => {
    setEditing(task)
    setEditTitle(task.title)
    setEditPoints(task.points)
  }

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault()
    if (!editTitle.trim() || !editing) return
    setSaving(true)
    const { error } = await supabase
      .from('daily_tasks')
      .update({ title: editTitle.trim(), points: editPoints })
      .eq('id', editing.id)
    if (!error) {
      setEditing(null)
      await fetchTasks()
    }
    setSaving(false)
  }

  const handleDelete = async (task: DailyTask) => {
    if (!window.confirm(`确认删除固定任务「${task.title}」吗？`)) return
    setDeletingId(task.id)
    const { error } = await supabase.from('daily_tasks').delete().eq('id', task.id)
    if (!error) {
      setTasks((prev) => prev.filter((t) => t.id !== task.id))
    }
    setDeletingId(null)
  }

  const filteredTasks =
    filter === 'all' ? tasks : tasks.filter((t) => t.points === filter)

  return (
    <div className="min-h-screen pb-28">
      <div className="mx-auto max-w-lg px-5">
        {/* 头部 */}
        <header className="pt-12">
          <p className="text-sm font-semibold text-brand-500">任务管理</p>
          <h1 className="mt-1 text-3xl font-bold leading-snug tracking-tight text-ink-900">
            把大目标拆成每天能盖章的小卡片
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-500">
            默认推荐 10 分标准任务，也可以切到 5 分轻量、20 分高难度或自定义分值。
          </p>
        </header>

        <div className="mt-5 space-y-4">
          {/* 任务管理 */}
          <section className="rounded-3xl border border-sand-200 bg-sand-50 p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-brand-500">任务管理</p>
                <h2 className="mt-0.5 text-xl font-bold text-ink-900">难度与积分</h2>
              </div>
              <button
                type="button"
                onClick={openCreate}
                className="flex items-center gap-1 rounded-full bg-brand-500 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-brand-600 active:scale-95"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="h-4 w-4">
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                新建
              </button>
            </div>

            {/* 难度筛选 */}
            <div className="mt-3 flex gap-2">
              {(['all', 5, 10, 20] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    filter === f
                      ? 'bg-brand-100 text-brand-600'
                      : 'bg-sand-100 text-ink-400 hover:bg-sand-200'
                  }`}
                >
                  {f === 'all' ? '全部' : `${f} 分`}
                </button>
              ))}
            </div>

            {/* 任务列表 */}
            {loading ? (
              <div className="py-8 text-center text-sm text-ink-400">加载中…</div>
            ) : filteredTasks.length === 0 ? (
              <div className="py-8 text-center text-sm text-ink-400">
                {tasks.length === 0
                  ? '还没有固定任务，点右上角「新建」写下第一张卡片'
                  : '该难度下暂无任务'}
              </div>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {filteredTasks.map((task) => (
                  <li
                    key={task.id}
                    className="flex items-center gap-3 rounded-2xl border border-sand-200 bg-white px-4 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink-900">{task.title}</p>
                      <p className="mt-0.5 text-xs text-ink-400">
                        {diffLabel(task.points)} · {task.points} 积分
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openEdit(task)}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sand-100 text-ink-500 transition hover:bg-brand-100 hover:text-brand-600"
                      aria-label="编辑"
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4">
                        <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
                        <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(task)}
                      disabled={deletingId === task.id}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sand-100 text-ink-500 transition hover:bg-brand-100 hover:text-brand-600 disabled:opacity-40"
                      aria-label="删除"
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4">
                        <polyline points="3 6 5 6 21 6" />
                        <path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" />
                        <path d="M10 11v6M14 11v6" />
                        <path d="M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2" />
                      </svg>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* 规则设置 */}
          <section className="rounded-3xl border border-sand-200 bg-sand-50 p-5">
            <p className="text-xs font-semibold text-brand-500">规则设置</p>
            <h2 className="mt-0.5 text-xl font-bold text-ink-900">补卡与连续奖励</h2>

            <div className="mt-3">
              <label className="mb-1.5 block text-sm font-medium text-ink-700">
                补卡消耗积分
              </label>
              <div className="flex items-center gap-2">
                <div className="flex flex-1 items-center gap-1 rounded-xl border border-sand-200 bg-white px-3 py-2.5">
                  <input
                    type="number"
                    min={0}
                    max={999}
                    value={makeupCost}
                    onChange={(e) => setMakeupCost(Number(e.target.value))}
                    className="w-full bg-transparent text-sm outline-none"
                  />
                  <span className="text-xs text-ink-400">分 / 次</span>
                </div>
                <button
                  type="button"
                  onClick={handleSaveCost}
                  disabled={savingCost}
                  className="rounded-xl bg-brand-500 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-brand-600 disabled:opacity-60"
                >
                  {savingCost ? '保存中…' : costSaved ? '已保存' : '保存'}
                </button>
              </div>
            </div>

            <div className="mt-4">
              <p className="mb-1.5 text-sm font-medium text-ink-700">连续打卡奖励</p>
              <p className="mb-2 text-xs text-ink-400">
                连续打卡到达里程碑时，自动一次性奖励额外积分。
              </p>
              <div className="flex flex-wrap gap-2">
                {STREAK_MILESTONES.map((m) => (
                  <span
                    key={m.days}
                    className="rounded-full bg-mint-100 px-3 py-1 text-xs font-medium text-mint-600"
                  >
                    {m.days} 天 +{m.bonus}
                  </span>
                ))}
              </div>
            </div>
          </section>

          {/* 账号 */}
          <section className="rounded-3xl border border-sand-200 bg-sand-50 p-5">
            <p className="text-xs font-semibold text-brand-500">账号</p>
            <div className="mt-2 flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-600">
                {user?.email?.[0]?.toUpperCase() ?? '?'}
              </div>
              <p className="flex-1 truncate text-sm text-ink-700">{user?.email}</p>
            </div>
            <button
              type="button"
              onClick={signOut}
              className="mt-3 w-full rounded-2xl border border-brand-200 py-2.5 text-sm font-medium text-brand-600 transition hover:bg-brand-50 active:scale-[0.98]"
            >
              退出登录
            </button>
          </section>
        </div>
      </div>

      {/* 新建任务弹框 */}
      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="写下一张新卡片">
        <form onSubmit={handleAdd} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-ink-700">任务名称</label>
            <input
              type="text"
              required
              autoFocus
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="例如：学 LLM 1 小时"
              className="w-full rounded-2xl border border-sand-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-200"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-700">难度与积分</label>
            <PointsPicker value={newPoints} onChange={setNewPoints} />
          </div>
          <button
            type="submit"
            disabled={adding}
            className="w-full rounded-2xl bg-brand-500 py-3 text-sm font-semibold text-white shadow-lg shadow-brand-300/50 transition hover:bg-brand-600 disabled:opacity-60"
          >
            {adding ? '保存中…' : '保存任务'}
          </button>
        </form>
      </Modal>

      {/* 编辑任务弹框 */}
      <Modal open={!!editing} onClose={() => setEditing(null)} title="编辑任务">
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-ink-700">任务名称</label>
            <input
              type="text"
              required
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="w-full rounded-2xl border border-sand-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-200"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-700">难度与积分</label>
            <PointsPicker value={editPoints} onChange={setEditPoints} />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-2xl bg-brand-500 py-3 text-sm font-semibold text-white shadow-lg shadow-brand-300/50 transition hover:bg-brand-600 disabled:opacity-60"
          >
            {saving ? '保存中…' : '保存修改'}
          </button>
        </form>
      </Modal>

      <BottomNav />
    </div>
  )
}
