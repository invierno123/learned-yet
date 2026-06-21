import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'
import { fetchTotalPoints } from '../lib/points'
import { fetchMakeupCost, evaluateStreakBonus } from '../lib/settings'
import { BottomNav } from '../components/BottomNav'
import { Modal } from '../components/Modal'
import { Calendar } from '../components/Calendar'
import type { Checkin, DailyTask, ExtraTask } from '../types'
import {
  CN_MONTHS,
  calcStreak,
  diffDays,
  todayStr,
  MAKEUP_WINDOW_DAYS,
} from '../lib/date'

export function CalendarPage() {
  const { user } = useAuth()
  const today = todayStr()

  const [checkins, setCheckins] = useState<Checkin[]>([])
  const [tasks, setTasks] = useState<DailyTask[]>([])
  const [totalPoints, setTotalPoints] = useState(0)
  const [makeupCost, setMakeupCost] = useState(20)
  const [loading, setLoading] = useState(true)

  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth())
  const [selected, setSelected] = useState<string | null>(null)

  // 补卡弹窗
  const [makeupDate, setMakeupDate] = useState<string | null>(null)
  const [makeupTasks, setMakeupTasks] = useState<string[]>([''])
  const [makeupBusy, setMakeupBusy] = useState(false)
  const [makeupError, setMakeupError] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    const [checkinsRes, tasksRes, points, cost] = await Promise.all([
      supabase.from('checkins').select('*'),
      supabase.from('daily_tasks').select('*'),
      fetchTotalPoints(),
      fetchMakeupCost(),
    ])
    if (checkinsRes.data) setCheckins(checkinsRes.data as Checkin[])
    if (tasksRes.data) setTasks(tasksRes.data as DailyTask[])
    setTotalPoints(points)
    setMakeupCost(cost)
    setLoading(false)
  }, [])

  useEffect(() => {
    if (!user) return
    void loadData()
  }, [user, loadData])

  const checkinsMap = useMemo(() => {
    const map = new Map<string, Checkin>()
    for (const c of checkins) map.set(c.date, c)
    return map
  }, [checkins])

  const streak = useMemo(
    () => calcStreak(new Set(checkinsMap.keys())),
    [checkinsMap],
  )

  const prevMonth = () => {
    if (month === 0) {
      setYear((y) => y - 1)
      setMonth(11)
    } else setMonth((m) => m - 1)
  }
  const nextMonth = () => {
    if (month === 11) {
      setYear((y) => y + 1)
      setMonth(0)
    } else setMonth((m) => m + 1)
  }

  const selectedCheckin = selected ? checkinsMap.get(selected) ?? null : null
  const selectedMakeupable =
    selected && !selectedCheckin && selected < today
      ? diffDays(selected, today) <= MAKEUP_WINDOW_DAYS
      : false

  const taskTitle = (id: string) => tasks.find((t) => t.id === id)?.title ?? '已完成任务'

  const openMakeup = (date: string) => {
    setMakeupDate(date)
    setMakeupTasks([''])
    setMakeupError(null)
  }

  const handleMakeup = async (e: FormEvent) => {
    e.preventDefault()
    if (!user || !makeupDate) return
    const validTasks = makeupTasks.map((t) => t.trim()).filter(Boolean)
    if (validTasks.length === 0) {
      setMakeupError('请至少填写一个补卡任务')
      return
    }
    if (totalPoints < makeupCost) {
      setMakeupError(`积分不足，补卡需要 ${makeupCost} 积分（当前 ${totalPoints}）`)
      return
    }

    setMakeupBusy(true)
    setMakeupError(null)
    const extra_tasks: ExtraTask[] = validTasks.map((t) => ({
      title: t,
      points: 0,
      done: true,
    }))

    const { error } = await supabase.from('checkins').insert({
      user_id: user.id,
      date: makeupDate,
      status: 'makeup',
      completed_task_ids: [],
      extra_tasks,
      points_earned: -makeupCost,
      streak_bonus: 0,
    })

    if (error) {
      setMakeupError(`补卡失败：${error.message}`)
    } else {
      const res = await evaluateStreakBonus(user.id)
      setMakeupDate(null)
      setSelected(null)
      await loadData()
      if (res.awarded > 0) {
        window.alert(`🎉 连续打卡达成 ${res.streak} 天，额外奖励 +${res.awarded} 积分！`)
      }
    }
    setMakeupBusy(false)
  }

  return (
    <div className="min-h-screen pb-28">
      <div className="mx-auto max-w-lg px-5">
        {/* 头部 */}
        <header className="pt-12">
          <p className="text-sm font-semibold text-brand-500">打卡日历</p>
          <h1 className="mt-1 text-3xl font-bold leading-snug tracking-tight text-ink-900">
            每一天都有自己的墨迹
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-500">
            点击某天查看明细。{MAKEUP_WINDOW_DAYS} 天内的缺卡可补回，补卡需消耗 {makeupCost} 积分。
          </p>
        </header>

        {loading ? (
          <div className="py-16 text-center text-sm text-ink-400">加载中…</div>
        ) : (
          <div className="mt-5 space-y-4">
            {/* 日历卡 */}
            <div className="rounded-3xl border border-sand-200 bg-sand-50 p-4">
              <div className="mb-3 flex items-center justify-between px-1">
                <div>
                  <p className="text-xs font-semibold text-brand-500">打卡日历</p>
                  <p className="text-xl font-bold text-ink-900">{CN_MONTHS[month]}手账</p>
                </div>
                <span className="rounded-full bg-mint-200/60 px-3 py-1 text-xs font-semibold text-mint-600">
                  连续 {streak} 天
                </span>
              </div>

              <Calendar
                year={year}
                month={month}
                checkinsMap={checkinsMap}
                selected={selected}
                onPrevMonth={prevMonth}
                onNextMonth={nextMonth}
                onDayClick={(d) => setSelected(d)}
              />
            </div>

            {/* 当天明细 */}
            <div className="rounded-3xl border border-sand-200 bg-sand-50 p-5">
              {!selected ? (
                <p className="py-6 text-center text-sm text-ink-400">
                  点击日历上的某一天，查看当天的手账明细。
                </p>
              ) : selectedCheckin ? (
                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-sm font-semibold text-ink-900">{selected}</p>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        selectedCheckin.status === 'makeup'
                          ? 'bg-brand-100 text-brand-600'
                          : 'bg-mint-200/60 text-mint-600'
                      }`}
                    >
                      {selectedCheckin.status === 'makeup' ? '补卡成功' : '打卡成功'}
                      {selectedCheckin.points_earned >= 0
                        ? ` · +${selectedCheckin.points_earned}`
                        : ` · ${selectedCheckin.points_earned}`}
                    </span>
                  </div>
                  <ul className="space-y-1.5 text-sm text-ink-700">
                    {selectedCheckin.completed_task_ids.map((id) => (
                      <li key={id} className="flex items-center gap-2">
                        <span className="text-mint-500">✓</span>
                        {taskTitle(id)}
                      </li>
                    ))}
                    {selectedCheckin.extra_tasks
                      .filter((x) => x.done !== false)
                      .map((x, i) => (
                        <li key={`e-${i}`} className="flex items-center gap-2">
                          <span className={selectedCheckin.status === 'makeup' ? 'text-brand-500' : 'text-mint-500'}>
                            {selectedCheckin.status === 'makeup' ? '✎' : '✨'}
                          </span>
                          {x.title}
                          {x.points > 0 && <span className="text-xs text-mint-600">+{x.points}</span>}
                        </li>
                      ))}
                  </ul>
                </div>
              ) : selectedMakeupable ? (
                <div className="text-center">
                  <p className="text-sm font-semibold text-ink-900">{selected}</p>
                  <p className="mt-2 text-sm text-ink-500">
                    这天缺卡了，还在 {MAKEUP_WINDOW_DAYS} 天补卡窗口内。
                  </p>
                  <button
                    type="button"
                    onClick={() => openMakeup(selected)}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-brand-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-brand-300/50 transition hover:bg-brand-600 active:scale-95"
                  >
                    📌 立即补卡（消耗 {makeupCost} 积分）
                  </button>
                </div>
              ) : (
                <div className="text-center">
                  <p className="text-sm font-semibold text-ink-900">{selected}</p>
                  <p className="mt-2 text-sm text-ink-400">
                    {selected < today ? '这天缺卡且已超过补卡窗口。' : '这天还没有打卡记录。'}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 补卡弹窗 */}
      <Modal open={!!makeupDate} onClose={() => setMakeupDate(null)} title={`补卡 · ${makeupDate ?? ''}`}>
        <form onSubmit={handleMakeup} className="space-y-4">
          <div className="flex items-center justify-between rounded-2xl bg-brand-50 px-4 py-3 text-sm">
            <span className="text-brand-700">补卡消耗</span>
            <span className="font-semibold text-brand-700">{makeupCost} 积分</span>
          </div>
          <p className="text-xs text-ink-500">
            当前总积分 <span className="font-semibold text-mint-600">{totalPoints}</span>，
            补卡后剩余 <span className="font-semibold text-brand-600">{totalPoints - makeupCost}</span>。
            需完成至少一个补卡任务（填写你当时实际完成的内容）。
          </p>

          <div className="space-y-2">
            <label className="block text-sm font-medium text-ink-700">补卡任务</label>
            {makeupTasks.map((t, i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  type="text"
                  value={t}
                  onChange={(e) =>
                    setMakeupTasks((prev) => prev.map((x, idx) => (idx === i ? e.target.value : x)))
                  }
                  placeholder="例如：补看了一节 LLM 课程"
                  className="flex-1 rounded-xl border border-sand-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-200"
                />
                {makeupTasks.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setMakeupTasks((prev) => prev.filter((_, idx) => idx !== i))}
                    className="text-ink-400 transition hover:text-brand-500"
                    aria-label="删除"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4">
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              onClick={() => setMakeupTasks((prev) => [...prev, ''])}
              className="text-sm font-medium text-brand-600 transition hover:text-brand-700"
            >
              + 再加一个补卡任务
            </button>
          </div>

          {makeupError && (
            <p className="rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-700">{makeupError}</p>
          )}

          <button
            type="submit"
            disabled={makeupBusy || totalPoints < makeupCost}
            className="w-full rounded-2xl bg-brand-500 py-3 text-sm font-semibold text-white shadow-lg shadow-brand-300/50 transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:bg-sand-300 disabled:text-ink-400 disabled:shadow-none"
          >
            {makeupBusy
              ? '补卡中…'
              : totalPoints < makeupCost
                ? '积分不足，无法补卡'
                : `确认补卡 · 消耗 ${makeupCost} 积分`}
          </button>
        </form>
      </Modal>

      <BottomNav />
    </div>
  )
}
