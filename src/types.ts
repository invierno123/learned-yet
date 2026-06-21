export interface DailyTask {
  id: string
  user_id: string
  title: string
  points: number
  created_at: string
}

export interface ExtraTask {
  title: string
  points: number
  done?: boolean
}

export type CheckinStatus = 'normal' | 'makeup' | 'missed'

export interface Checkin {
  id: string
  user_id: string
  date: string
  status: CheckinStatus
  completed_task_ids: string[]
  extra_tasks: ExtraTask[]
  points_earned: number
  streak_bonus: number
  created_at: string
}

export interface UserSettings {
  user_id: string
  makeup_cost: number
  awarded_streak_milestone: number
  streak_bonus_total: number
  created_at: string
}

export interface Wish {
  id: string
  user_id: string
  title: string
  points_required: number
  image_url: string | null
  redeemed: boolean
  created_at: string
}
