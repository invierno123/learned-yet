// 统一使用「本地时区」的日期处理，避免 toISOString 带来的 UTC 偏差

export function toDateStr(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function todayStr(): string {
  return toDateStr(new Date())
}

export function parseDateStr(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

// 返回 to - from 的天数差（按自然日计算）
export function diffDays(from: string, to: string): number {
  const a = parseDateStr(from).getTime()
  const b = parseDateStr(to).getTime()
  return Math.round((b - a) / 86_400_000)
}

export const WEEKDAY_LABELS = ['日', '一', '二', '三', '四', '五', '六']

export const CN_MONTHS = [
  '一月', '二月', '三月', '四月', '五月', '六月',
  '七月', '八月', '九月', '十月', '十一月', '十二月',
]

// 连续打卡天数：从今天（今天没打卡则从昨天）往前数连续有记录的天数
export function calcStreak(dateSet: Set<string>): number {
  let count = 0
  const cursor = new Date()
  if (!dateSet.has(toDateStr(cursor))) cursor.setDate(cursor.getDate() - 1)
  while (dateSet.has(toDateStr(cursor))) {
    count++
    cursor.setDate(cursor.getDate() - 1)
  }
  return count
}

// 补卡窗口：缺卡后 N 天内可补
export const MAKEUP_WINDOW_DAYS = 2

// 补卡消耗积分（默认值，用户可在设置页修改）
export const DEFAULT_MAKEUP_COST = 20

// 连续打卡里程碑奖励（连续天数达到节点时一次性奖励额外积分，不重复发放）
export const STREAK_MILESTONES: { days: number; bonus: number }[] = [
  { days: 7, bonus: 20 },
  { days: 14, bonus: 30 },
  { days: 30, bonus: 50 },
  { days: 60, bonus: 100 },
  { days: 100, bonus: 200 },
]

export function milestoneBonusFor(streak: number): number {
  return STREAK_MILESTONES.find((m) => m.days === streak)?.bonus ?? 0
}
