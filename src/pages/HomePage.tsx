import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'
import { fetchTotalPoints } from '../lib/points'
import { evaluateStreakBonus } from '../lib/settings'
import { toDateStr, todayStr, MAKEUP_WINDOW_DAYS, calcStreak } from '../lib/date'
import { BottomNav } from '../components/BottomNav'
import { Modal } from '../components/Modal'
import type { Checkin, DailyTask, ExtraTask } from '../types'

interface LocalExtra {
  title: string
  points: number
  done: boolean
}

const EXTRA_PRESETS = [3, 5, 10]

function addDays(base: Date, delta: number): Date {
  const d = new Date(base)
  d.setDate(d.getDate() + delta)
  return d
}

export function HomePage() {
  const { user } = useAuth()
  const today = todayStr()

  const [tasks, setTasks] = useState<DailyTask[]>([])
  const [checkins, setCheckins] = useState<Checkin[]>([])
  const [totalPoints, setTotalPoints] = useState(0)
  const [loading, setLoading] = useState(true)

  const [checkedTaskIds, setCheckedTaskIds] = useState<Set<string>>(new Set())
  const [extras, setExtras] = useState<LocalExtra[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [celebration, setCelebration] = useState<string | null>(null)

  // 随机任务弹框
  const [showExtraModal, setShowExtraModal] = useState(false)
  const [extraTitle, setExtraTitle] = useState('')
  const [extraPoints, setExtraPoints] = useState(5)

  const loadData = useCallback(async () => {
    setLoading(true)
    const [tasksRes, checkinsRes, points] = await Promise.all([
      supabase.from('daily_tasks').select('*').order('created_at', { ascending: true }),
      supabase.from('checkins').select('*'),
      fetchTotalPoints(),
    ])
    if (tasksRes.data) setTasks(tasksRes.data as DailyTask[])
    const allCheckins = (checkinsRes.data ?? []) as Checkin[]
    setCheckins(allCheckins)
    setTotalPoints(points)

    // 回填今天已保存的进度
    const tc = allCheckins.find((c) => c.date === today)
    if (tc) {
      setCheckedTaskIds(new Set(tc.completed_task_ids))
      setExtras(
        tc.extra_tasks.map((x) => ({
          title: x.title,
          points: x.points,
          done: x.done !== false,
        })),
      )
    } else {
      setCheckedTaskIds(new Set())
      setExtras([])
    }
    setLoading(false)
  }, [today])

  useEffect(() => {
    if (!user) return
    void loadData()
  }, [user, loadData])

  const checkinsMap = useMemo(() => {
    const map = new Map<string, Checkin>()
    for (const c of checkins) map.set(c.date, c)
    return map
  }, [checkins])

  const todayCheckin = checkinsMap.get(today) ?? null

  const streak = useMemo(
    () => calcStreak(new Set(checkinsMap.keys())),
    [checkinsMap],
  )

  const makeupableCount = useMemo(() => {
    if (checkins.length === 0) return 0
    const earliest = checkins.map((c) => c.date).sort()[0]
    let n = 0
    for (let i = 1; i <= MAKEUP_WINDOW_DAYS; i++) {
      const d = toDateStr(addDays(new Date(), -i))
      if (d >= earliest && !checkinsMap.has(d)) n++
    }
    return n
  }, [checkins, checkinsMap])

  const toggleTask = (id: string) => {
    setCheckedTaskIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleExtra = (i: number) =>
    setExtras((prev) => prev.map((x, idx) => (idx === i ? { ...x, done: !x.done } : x)))
  const removeExtra = (i: number) =>
    setExtras((prev) => prev.filter((_, idx) => idx !== i))

  const openExtraModal = () => {
    setExtraTitle('')
    setExtraPoints(5)
    setShowExtraModal(true)
  }

  const submitExtra = (e: FormEvent) => {
    e.preventDefault()
    const title = extraTitle.trim()
    if (!title) return
    setExtras((prev) => [...prev, { title, points: extraPoints, done: false }])
    setShowExtraModal(false)
  }

  const allTasksDone = tasks.length > 0 && tasks.every((t) => checkedTaskIds.has(t.id))
  const doneCount = tasks.filter((t) => checkedTaskIds.has(t.id)).length

  // 今日可得 = 已完成固定任务 + 已完成随机任务
  const previewPoints = useMemo(() => {
    const fixed = tasks
      .filter((t) => checkedTaskIds.has(t.id))
      .reduce((s, t) => s + t.points, 0)
    const extra = extras.filter((x) => x.done).reduce((s, x) => s + x.points, 0)
    return fixed + extra
  }, [tasks, checkedTaskIds, extras])

  // 是否有未保存改动
  const dirty = useMemo(() => {
    if (!todayCheckin) return true
    const savedIds = new Set(todayCheckin.completed_task_ids)
    if (savedIds.size !== checkedTaskIds.size) return true
    for (const id of checkedTaskIds) if (!savedIds.has(id)) return true
    const savedExtras = JSON.stringify(
      todayCheckin.extra_tasks.map((x) => [x.title, x.points, x.done !== false]),
    )
    const localExtras = JSON.stringify(extras.map((x) => [x.title, x.points, x.done]))
    return savedExtras !== localExtras
  }, [todayCheckin, checkedTaskIds, extras])

  const handleSave = async () => {
    if (!user || !allTasksDone) return
    setSubmitting(true)
    setError(null)

    const extra_tasks: ExtraTask[] = extras.map((x) => ({
      title: x.title,
      points: x.points,
      done: x.done,
    }))

    const { error: upsertError } = await supabase
      .from('checkins')
      .upsert(
        {
          user_id: user.id,
          date: today,
          status: 'normal',
          completed_task_ids: [...checkedTaskIds],
          extra_tasks,
          points_earned: previewPoints,
          streak_bonus: 0,
        },
        { onConflict: 'user_id,date' },
      )

    if (upsertError) {
      setError(`保存失败：${upsertError.message}`)
    } else {
      // 重新评估连续打卡里程碑，补发奖励
      const res = await evaluateStreakBonus(user.id)
      if (res.awarded > 0) {
        setCelebration(`连续打卡 ${res.streak} 天！额外奖励 +${res.awarded} 积分 🎉`)
      }
      await loadData()
    }
    setSubmitting(false)
  }

  const checkedIn = !!todayCheckin

  return (
    <div className="min-h-screen pb-28">
      <div className="mx-auto max-w-lg px-5">
        {/* 文艺头部 */}
        <header className="pt-12">
          <p className="text-sm font-semibold text-brand-500">打卡积分商城</p>
          <h1 className="mt-1 text-3xl font-bold leading-snug tracking-tight text-ink-900">
            把今天的坚持，
            <br />
            盖成一枚温柔印章
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-500">
            完成全部固定任务即算打卡成功，随机任务额外加分、不影响判定。
          </p>
        </header>

        {loading ? (
          <div className="py-16 text-center text-sm text-ink-400">加载中…</div>
        ) : (
          <div className="mt-5 space-y-4">
            {/* 里程碑奖励庆祝 */}
            {celebration && (
              <div className="flex items-center gap-3 rounded-2xl border border-mint-300 bg-mint-50 px-4 py-3">
                <span className="text-2xl">🎉</span>
                <p className="flex-1 text-sm font-semibold text-mint-600">{celebration}</p>
                <button
                  type="button"
                  onClick={() => setCelebration(null)}
                  className="text-ink-400 transition hover:text-ink-700"
                  aria-label="关闭"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            )}

            {/* 今日书页 + 总积分 */}
            <div className="relative overflow-hidden rounded-3xl border border-sand-200 bg-sand-50 p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm text-ink-500">
                    {checkedIn ? '今日已得' : '今日可得'}
                  </p>
                  <p className="mt-1 text-4xl font-bold tracking-tight text-ink-900">
                    +{previewPoints}
                  </p>
                  <p className="mt-1.5 text-sm text-ink-500">
                    已连续打卡 <span className="font-semibold text-brand-600">{streak}</span> 天
                  </p>
                </div>
                <div className="relative flex h-24 w-24 shrink-0 flex-col items-center justify-center rounded-full bg-mint-200/70 text-center">
                  <span className="absolute -right-1 -top-1 text-lg">🌿</span>
                  <span className="text-xs text-mint-600">总积分</span>
                  <span className="text-2xl font-bold text-mint-600">{totalPoints}</span>
                </div>
              </div>
            </div>

            {/* 补卡提醒入口 */}
            {makeupableCount > 0 && (
              <Link
                to="/calendar"
                className="flex items-center gap-3 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3 transition hover:bg-brand-100"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-lg">
                  📌
                </span>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-brand-700">
                    你有 {makeupableCount} 天缺卡可以补回
                  </p>
                  <p className="text-xs text-brand-500">点击去日历补卡，别让书页留白</p>
                </div>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4 text-brand-400">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </Link>
            )}

            {tasks.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-sand-300 bg-sand-50 px-4 py-10 text-center text-sm text-ink-400">
                还没有固定任务，先去
                <Link to="/settings" className="mx-1 font-semibold text-brand-500 underline">
                  任务页
                </Link>
                写下第一张卡片吧
              </div>
            ) : (
              <section>
                <div className="mb-2 flex items-center justify-between px-1">
                  <h2 className="text-base font-bold text-ink-900">今日固定任务</h2>
                  <div className="flex items-center gap-2">
                    {checkedIn && allTasksDone && (
                      <span className="rounded-full bg-mint-200/60 px-2 py-0.5 text-xs font-semibold text-mint-600">
                        已打卡
                      </span>
                    )}
                    <span className="text-xs text-ink-400">
                      {doneCount}/{tasks.length} 已盖章
                    </span>
                  </div>
                </div>

                <ul className="space-y-2.5">
                  {tasks.map((task) => {
                    const checked = checkedTaskIds.has(task.id)
                    return (
                      <li key={task.id}>
                        <button
                          type="button"
                          onClick={() => toggleTask(task.id)}
                          className={`flex w-full items-center gap-3 rounded-2xl border px-4 py-3.5 text-left transition ${
                            checked
                              ? 'border-mint-200 bg-mint-100'
                              : 'border-sand-200 bg-sand-50 hover:border-mint-200'
                          }`}
                        >
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition ${
                              checked
                                ? 'border-mint-500 bg-mint-500 text-white'
                                : 'border-sand-300 text-transparent'
                            }`}
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} className="h-4 w-4">
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                          </span>
                          <span
                            className={`flex-1 text-sm font-medium ${
                              checked ? 'text-ink-500 line-through' : 'text-ink-900'
                            }`}
                          >
                            {task.title}
                          </span>
                          <span className="shrink-0 rounded-full bg-mint-200/60 px-2 py-0.5 text-xs font-semibold text-mint-600">
                            +{task.points}
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </section>
            )}

            {/* 今日随机任务 */}
            <section className="rounded-3xl border border-dashed border-sand-300 bg-sand-50/60 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1">
                  <h2 className="text-base font-bold text-ink-900">今日随机任务</h2>
                  <p className="mt-1 text-xs leading-relaxed text-ink-500">
                    临时想做的小事，勾选完成即额外加分；不做也不影响今日打卡。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openExtraModal}
                  className="flex shrink-0 items-center gap-1 rounded-full bg-brand-500 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-brand-600 active:scale-95"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="h-4 w-4">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                  添加
                </button>
              </div>

              {extras.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {extras.map((x, i) => (
                    <li
                      key={i}
                      className="flex items-center gap-3 rounded-2xl bg-sand-50 px-3 py-2.5"
                    >
                      <input
                        type="checkbox"
                        checked={x.done}
                        onChange={() => toggleExtra(i)}
                        className="h-4 w-4 shrink-0 accent-mint-500"
                      />
                      <span
                        className={`flex-1 text-sm ${
                          x.done ? 'text-ink-500 line-through' : 'text-ink-900'
                        }`}
                      >
                        {x.title}
                      </span>
                      <span className="text-xs font-semibold text-mint-600">+{x.points}</span>
                      <button
                        type="button"
                        onClick={() => removeExtra(i)}
                        className="text-ink-400 transition hover:text-brand-500"
                        aria-label="删除"
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4">
                          <line x1="18" y1="6" x2="6" y2="18" />
                          <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {error && (
              <p className="rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-700">{error}</p>
            )}

            {/* 保存 / 完成打卡按钮 */}
            {tasks.length > 0 && (
              <button
                type="button"
                onClick={handleSave}
                disabled={!allTasksDone || submitting || (checkedIn && !dirty)}
                className="w-full rounded-2xl bg-brand-500 py-3.5 text-sm font-semibold text-white shadow-lg shadow-brand-300/50 transition hover:bg-brand-600 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-sand-300 disabled:text-ink-400 disabled:shadow-none"
              >
                {submitting
                  ? '保存中…'
                  : !allTasksDone
                    ? `还需完成 ${tasks.length - doneCount} 个固定任务`
                    : checkedIn
                      ? dirty
                        ? `更新今日记录 · +${previewPoints}`
                        : '今日已打卡 ✓'
                      : `完成打卡 · 盖下 +${previewPoints} 印章`}
              </button>
            )}
          </div>
        )}
      </div>

      {/* 添加随机任务弹框 */}
      <Modal open={showExtraModal} onClose={() => setShowExtraModal(false)} title="添加随机任务">
        <form onSubmit={submitExtra} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-ink-700">任务内容</label>
            <input
              type="text"
              required
              autoFocus
              value={extraTitle}
              onChange={(e) => setExtraTitle(e.target.value)}
              placeholder="例如：读一篇论文摘要"
              className="w-full rounded-2xl border border-sand-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-200"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-700">额外积分</label>
            <div className="flex gap-2">
              {EXTRA_PRESETS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setExtraPoints(p)}
                  className={`flex-1 rounded-xl py-2.5 text-sm font-medium transition ${
                    extraPoints === p
                      ? 'bg-brand-500 text-white shadow shadow-brand-300/50'
                      : 'bg-sand-100 text-ink-500 hover:bg-sand-200'
                  }`}
                >
                  +{p}
                </button>
              ))}
              <div
                className={`flex items-center gap-1 rounded-xl border px-2.5 transition ${
                  EXTRA_PRESETS.includes(extraPoints)
                    ? 'border-sand-200 bg-white'
                    : 'border-brand-400 bg-white ring-2 ring-brand-200'
                }`}
              >
                <input
                  type="number"
                  min={1}
                  max={999}
                  value={extraPoints}
                  onChange={(e) => setExtraPoints(Number(e.target.value))}
                  className="w-12 bg-transparent text-center text-sm outline-none"
                  aria-label="自定义分值"
                />
                <span className="text-xs text-ink-400">分</span>
              </div>
            </div>
          </div>
          <button
            type="submit"
            className="w-full rounded-2xl bg-brand-500 py-3 text-sm font-semibold text-white shadow-lg shadow-brand-300/50 transition hover:bg-brand-600"
          >
            添加到今日
          </button>
        </form>
      </Modal>

      <BottomNav />
    </div>
  )
}
