import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'
import { fetchTotalPoints } from '../lib/points'
import { BottomNav } from '../components/BottomNav'
import { Modal } from '../components/Modal'
import type { Wish } from '../types'

const CARD_TINTS = ['bg-sand-200', 'bg-mint-100', 'bg-brand-100']

function formatMonthDay(iso: string): string {
  const d = new Date(iso)
  return `${d.getMonth() + 1} 月 ${String(d.getDate()).padStart(2, '0')} 日`
}

export function ShopPage() {
  const { user } = useAuth()

  const [wishes, setWishes] = useState<Wish[]>([])
  const [totalPoints, setTotalPoints] = useState(0)
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)

  // 添加心愿弹框
  const [showAdd, setShowAdd] = useState(false)
  const [title, setTitle] = useState('')
  const [points, setPoints] = useState(100)
  const [imageUrl, setImageUrl] = useState('')
  const [adding, setAdding] = useState(false)

  const loadData = useCallback(async () => {
    setLoading(true)
    const [wishesRes, pts] = await Promise.all([
      supabase.from('wishes').select('*').order('created_at', { ascending: true }),
      fetchTotalPoints(),
    ])
    if (wishesRes.data) setWishes(wishesRes.data as Wish[])
    setTotalPoints(pts)
    setLoading(false)
  }, [])

  useEffect(() => {
    if (!user) return
    void loadData()
  }, [user, loadData])

  const redeemedList = useMemo(() => wishes.filter((w) => w.redeemed), [wishes])

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !user) return
    setAdding(true)
    const { error } = await supabase.from('wishes').insert({
      user_id: user.id,
      title: title.trim(),
      points_required: points,
      image_url: imageUrl.trim() || null,
    })
    if (!error) {
      setTitle('')
      setPoints(100)
      setImageUrl('')
      setShowAdd(false)
      await loadData()
    }
    setAdding(false)
  }

  const handleRedeem = async (wish: Wish) => {
    if (totalPoints < wish.points_required) return
    if (!window.confirm(`确认用 ${wish.points_required} 积分兑换「${wish.title}」吗？`)) return
    setBusyId(wish.id)
    const { error } = await supabase
      .from('wishes')
      .update({ redeemed: true })
      .eq('id', wish.id)
    if (!error) await loadData()
    setBusyId(null)
  }

  return (
    <div className="min-h-screen pb-28">
      <div className="mx-auto max-w-lg px-5">
        {/* 头部 */}
        <header className="pt-12">
          <p className="text-sm font-semibold text-brand-500">心愿商城</p>
          <h1 className="mt-1 text-3xl font-bold leading-snug tracking-tight text-ink-900">
            把积分换成看得见的奖励
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-500">
            这里不处理真实物流，只记录你为自己兑现承诺的那一刻。
          </p>
        </header>

        {loading ? (
          <div className="py-16 text-center text-sm text-ink-400">加载中…</div>
        ) : (
          <div className="mt-5 space-y-4">
            {/* 商城卡 */}
            <section className="rounded-3xl border border-sand-200 bg-sand-50 p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-brand-500">心愿商城</p>
                  <h2 className="mt-0.5 text-xl font-bold text-ink-900">攒给自己的礼物</h2>
                </div>
                <span className="rounded-full bg-mint-200/60 px-3 py-1 text-sm font-bold text-mint-600">
                  {totalPoints} 分
                </span>
              </div>

              {wishes.length === 0 ? (
                <div className="py-10 text-center text-sm text-ink-400">
                  还没有心愿礼物，点下方按钮添加一个吧
                </div>
              ) : (
                <div className="mt-4 grid grid-cols-2 gap-3">
                  {wishes.map((wish, i) => {
                    const affordable = totalPoints >= wish.points_required
                    return (
                      <div
                        key={wish.id}
                        className="flex flex-col overflow-hidden rounded-2xl border border-sand-200 bg-white"
                      >
                        <div
                          className={`flex aspect-square items-center justify-center ${CARD_TINTS[i % CARD_TINTS.length]}`}
                        >
                          {wish.image_url ? (
                            <img
                              src={wish.image_url}
                              alt={wish.title}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span className="text-4xl">{wish.redeemed ? '🎀' : '🎁'}</span>
                          )}
                        </div>
                        <div className="flex flex-1 flex-col p-3">
                          <p className="line-clamp-2 text-sm font-semibold text-ink-900">
                            {wish.title}
                          </p>
                          <p className="mt-1 text-xs text-ink-400">
                            需要 {wish.points_required} 积分
                          </p>
                          <div className="mt-2.5">
                            {wish.redeemed ? (
                              <div className="flex items-center justify-center gap-1 rounded-xl bg-sand-100 py-2 text-xs font-medium text-ink-500">
                                ✨ 已兑换
                              </div>
                            ) : affordable ? (
                              <button
                                type="button"
                                onClick={() => handleRedeem(wish)}
                                disabled={busyId === wish.id}
                                className="w-full rounded-xl bg-brand-500 py-2 text-xs font-semibold text-white transition hover:bg-brand-600 active:scale-95 disabled:opacity-60"
                              >
                                {busyId === wish.id ? '兑换中…' : '兑换'}
                              </button>
                            ) : (
                              <div className="w-full rounded-xl bg-sand-100 py-2 text-center text-xs font-medium text-ink-400">
                                积分不足
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowAdd(true)}
                className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-brand-300 py-3 text-sm font-medium text-brand-600 transition hover:bg-brand-50"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="h-4 w-4">
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                添加心愿礼物
              </button>
            </section>

            {/* 已兑换记录 */}
            {redeemedList.length > 0 && (
              <section className="rounded-3xl border border-sand-200 bg-sand-50 p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-brand-500">已兑换记录</p>
                    <h2 className="mt-0.5 text-xl font-bold text-ink-900">拆开的礼盒</h2>
                  </div>
                  <span className="rounded-full bg-mint-200/60 px-3 py-1 text-xs font-semibold text-mint-600">
                    {redeemedList.length} 件
                  </span>
                </div>
                <ul className="mt-3 space-y-2">
                  {redeemedList.map((w) => (
                    <li
                      key={w.id}
                      className="flex items-center justify-between rounded-2xl bg-white px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink-900">{w.title}</p>
                        <p className="mt-0.5 text-xs text-ink-400">
                          {formatMonthDay(w.created_at)} · 已记录兑换
                        </p>
                      </div>
                      <span className="shrink-0 text-sm font-medium text-brand-500">已兑现</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </div>

      {/* 添加心愿弹框 */}
      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="添加心愿礼物">
        <form onSubmit={handleAdd} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-ink-700">礼物名称</label>
            <input
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="例如：周末手冲咖啡"
              className="w-full rounded-2xl border border-sand-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-200"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-ink-700">所需积分</label>
            <input
              type="number"
              min={1}
              required
              value={points}
              onChange={(e) => setPoints(Number(e.target.value))}
              className="w-full rounded-2xl border border-sand-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-200"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-ink-700">
              图片链接 <span className="text-ink-400">（可选）</span>
            </label>
            <input
              type="url"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="https://…"
              className="w-full rounded-2xl border border-sand-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-200"
            />
          </div>
          <button
            type="submit"
            disabled={adding}
            className="w-full rounded-2xl bg-brand-500 py-3 text-sm font-semibold text-white shadow-lg shadow-brand-300/50 transition hover:bg-brand-600 disabled:opacity-60"
          >
            {adding ? '添加中…' : '添加心愿'}
          </button>
        </form>
      </Modal>

      <BottomNav />
    </div>
  )
}
