import { supabase } from './supabase'

// 总积分 = 所有打卡记录获得的积分 - 已兑换心愿消耗的积分
// （RLS 已限制只返回当前登录用户的数据）
export async function fetchTotalPoints(): Promise<number> {
  const [{ data: checkins }, { data: wishes }, { data: settings }] = await Promise.all([
    supabase.from('checkins').select('points_earned, streak_bonus'),
    supabase.from('wishes').select('points_required').eq('redeemed', true),
    supabase.from('user_settings').select('streak_bonus_total').maybeSingle(),
  ])

  const earned = (checkins ?? []).reduce(
    (sum, c) => sum + (c.points_earned ?? 0) + (c.streak_bonus ?? 0),
    0,
  )
  const spent = (wishes ?? []).reduce(
    (sum, w) => sum + (w.points_required ?? 0),
    0,
  )
  const streakBonusTotal = settings?.streak_bonus_total ?? 0

  return earned + streakBonusTotal - spent
}
