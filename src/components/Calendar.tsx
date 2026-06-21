import type { Checkin } from '../types'
import {
  WEEKDAY_LABELS,
  diffDays,
  MAKEUP_WINDOW_DAYS,
  toDateStr,
  todayStr,
} from '../lib/date'

export type DayStatus =
  | 'checked' // 已打卡（正常）
  | 'makeup' // 已补卡
  | 'today' // 今日待打卡
  | 'makeupable' // 缺卡可补（7天内）
  | 'missed' // 永久缺卡（超7天）
  | 'future' // 未来日期
  | 'blank' // 占位空格

interface CalendarProps {
  year: number
  month: number // 0-11
  checkinsMap: Map<string, Checkin>
  selected?: string | null
  onPrevMonth: () => void
  onNextMonth: () => void
  onDayClick: (dateStr: string, status: DayStatus) => void
}

interface DayCell {
  key: string
  dateStr: string
  day: number
  status: DayStatus
}

function buildDays(
  year: number,
  month: number,
  checkinsMap: Map<string, Checkin>,
): DayCell[] {
  const today = todayStr()
  const firstDay = new Date(year, month, 1)
  const leadingBlanks = firstDay.getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()

  const cells: DayCell[] = []
  for (let i = 0; i < leadingBlanks; i++) {
    cells.push({ key: `blank-${i}`, dateStr: '', day: 0, status: 'blank' })
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = toDateStr(new Date(year, month, d))
    let status: DayStatus
    const checkin = checkinsMap.get(dateStr)
    if (checkin) {
      status = checkin.status === 'makeup' ? 'makeup' : 'checked'
    } else if (dateStr === today) {
      status = 'today'
    } else if (dateStr > today) {
      status = 'future'
    } else {
      status = diffDays(dateStr, today) <= MAKEUP_WINDOW_DAYS ? 'makeupable' : 'missed'
    }
    cells.push({ key: dateStr, dateStr, day: d, status })
  }
  return cells
}

const STATUS_STYLE: Record<DayStatus, string> = {
  checked: 'bg-mint-200 text-mint-600 font-medium',
  makeup: 'bg-brand-200 text-brand-700 font-medium',
  today: 'bg-brand-500 text-white font-bold',
  makeupable: 'bg-brand-300/70 text-white font-medium',
  missed: 'bg-sand-200 text-ink-400 line-through',
  future: 'text-ink-400/60',
  blank: '',
}

const LEGEND: { label: string; dot: string }[] = [
  { label: '成功', dot: 'bg-mint-300' },
  { label: '补卡', dot: 'bg-brand-200' },
  { label: '缺卡', dot: 'bg-brand-300' },
  { label: '永久缺卡', dot: 'bg-sand-300' },
]

export function Calendar({
  year,
  month,
  checkinsMap,
  selected,
  onPrevMonth,
  onNextMonth,
  onDayClick,
}: CalendarProps) {
  const cells = buildDays(year, month, checkinsMap)

  return (
    <div>
      {/* 月份切换 */}
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          onClick={onPrevMonth}
          className="flex h-8 w-8 items-center justify-center rounded-full text-ink-400 transition hover:bg-sand-200 hover:text-ink-700"
          aria-label="上个月"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>
        <h3 className="text-sm font-semibold text-ink-700">
          {year} 年 {month + 1} 月
        </h3>
        <button
          type="button"
          onClick={onNextMonth}
          className="flex h-8 w-8 items-center justify-center rounded-full text-ink-400 transition hover:bg-sand-200 hover:text-ink-700"
          aria-label="下个月"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5">
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </button>
      </div>

      {/* 星期表头 */}
      <div className="mb-1 grid grid-cols-7 text-center text-xs text-ink-400">
        {WEEKDAY_LABELS.map((w) => (
          <div key={w} className="py-1">
            {w}
          </div>
        ))}
      </div>

      {/* 日期格子 */}
      <div className="grid grid-cols-7 gap-1.5">
        {cells.map((cell) =>
          cell.status === 'blank' ? (
            <div key={cell.key} />
          ) : (
            <button
              key={cell.key}
              type="button"
              disabled={cell.status === 'future'}
              onClick={() => onDayClick(cell.dateStr, cell.status)}
              className={`flex aspect-square items-center justify-center rounded-full text-sm transition disabled:cursor-default ${STATUS_STYLE[cell.status]} ${
                selected === cell.dateStr ? 'ring-2 ring-brand-500 ring-offset-1 ring-offset-sand-50' : ''
              } ${cell.status !== 'future' ? 'hover:opacity-80' : ''}`}
            >
              {cell.day}
            </button>
          ),
        )}
      </div>

      {/* 图例 */}
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 border-t border-sand-200 pt-3 text-xs text-ink-500">
        {LEGEND.map((item) => (
          <div key={item.label} className="flex items-center gap-1.5">
            <span className={`inline-block h-3 w-3 rounded-full ${item.dot}`} />
            {item.label}
          </div>
        ))}
      </div>
    </div>
  )
}
