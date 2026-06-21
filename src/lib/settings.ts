import { supabase } from './supabase'
import { DEFAULT_MAKEUP_COST, STREAK_MILESTONES, calcStreak } from './date'

interface SettingsRow {
  makeup_cost: number
  awarded_streak_milestone: number
  streak_bonus_total: number
}

async function fetchSettings(): Promise<SettingsRow> {
  const { data } = await supabase
    .from('user_settings')
    .select('makeup_cost, awarded_streak_milestone, streak_bonus_total')
    .maybeSingle()
  return {
    makeup_cost: data?.makeup_cost ?? DEFAULT_MAKEUP_COST,
    awarded_streak_milestone: data?.awarded_streak_milestone ?? 0,
    streak_bonus_total: data?.streak_bonus_total ?? 0,
  }
}

async function writeSettings(userId: string, row: SettingsRow): Promise<void> {
  await supabase
    .from('user_settings')
    .upsert({ user_id: userId, ...row }, { onConflict: 'user_id' })
}

export async function fetchMakeupCost(): Promise<number> {
  return (await fetchSettings()).makeup_cost
}

export async function fetchStreakBonusTotal(): Promise<number> {
  return (await fetchSettings()).streak_bonus_total
}

export async function saveMakeupCost(
  userId: string,
  cost: number,
): Promise<{ error: unknown }> {
  try {
    const s = await fetchSettings()
    await writeSettings(userId, { ...s, makeup_cost: cost })
    return { error: null }
  } catch (error) {
    return { error }
  }
}

// 打卡 / 补卡后调用：根据当前连续天数补发尚未发放的里程碑奖励
// 返回本次「新发放」的奖励积分与当前连续天数
export async function evaluateStreakBonus(
  userId: string,
): Promise<{ awarded: number; streak: number }> {
  const { data: rows } = await supabase.from('checkins').select('date')
  const streak = calcStreak(new Set((rows ?? []).map((c) => c.date)))

  const s = await fetchSettings()
  let awardedMilestone = s.awarded_streak_milestone
  // 断签重置：当前连续低于已发里程碑，说明中断过，重新累积（已发奖励不收回）
  if (streak < awardedMilestone) awardedMilestone = 0

  const newMilestones = STREAK_MILESTONES.filter(
    (m) => m.days <= streak && m.days > awardedMilestone,
  )

  if (newMilestones.length === 0) {
    if (awardedMilestone !== s.awarded_streak_milestone) {
      await writeSettings(userId, { ...s, awarded_streak_milestone: awardedMilestone })
    }
    return { awarded: 0, streak }
  }

  const addBonus = newMilestones.reduce((sum, m) => sum + m.bonus, 0)
  const newAwarded = Math.max(awardedMilestone, ...newMilestones.map((m) => m.days))
  await writeSettings(userId, {
    ...s,
    awarded_streak_milestone: newAwarded,
    streak_bonus_total: s.streak_bonus_total + addBonus,
  })
  return { awarded: addBonus, streak }
}
