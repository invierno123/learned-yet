import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

type Mode = 'login' | 'register'

export function LoginPage() {
  const navigate = useNavigate()
  const { signIn, signUp } = useAuth()

  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setInfo(null)
    setLoading(true)

    if (mode === 'login') {
      const { error } = await signIn(email, password)
      if (error) {
        if (error.message.toLowerCase().includes('email not confirmed')) {
          setError('邮箱尚未验证，请先去邮箱点击确认链接，或在 Supabase 后台关闭邮箱验证后重试。')
        } else if (error.message.toLowerCase().includes('invalid login credentials')) {
          setError('邮箱或密码错误，请重新输入。')
        } else {
          setError(error.message)
        }
      } else {
        navigate('/', { replace: true })
      }
    } else {
      const { error } = await signUp(email, password)
      if (error) {
        if (error.message.toLowerCase().includes('already registered')) {
          setError('该邮箱已注册，请直接登录。')
        } else {
          setError(error.message)
        }
      } else {
        setInfo('注册成功！如果 Supabase 开启了邮箱验证，请先去邮箱点击确认链接，再回来登录。若已关闭验证，直接切到登录页即可。')
        setMode('login')
      }
    }

    setLoading(false)
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-50 via-brand-100 to-mint-400/20 px-4">
      <div className="w-full max-w-sm rounded-3xl bg-white/90 p-8 shadow-xl shadow-brand-200/50 backdrop-blur">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-500 text-2xl shadow-lg shadow-brand-300">
            <span role="img" aria-label="logo">
              ✨
            </span>
          </div>
          <h1 className="text-xl font-bold text-gray-800">打卡积分商城</h1>
          <p className="mt-1 text-sm text-gray-500">坚持每一天，兑换小心愿</p>
        </div>

        <div className="mb-6 flex rounded-xl bg-brand-50 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login')
              setError(null)
              setInfo(null)
            }}
            className={`flex-1 rounded-lg py-2 text-sm font-medium transition ${
              mode === 'login'
                ? 'bg-white text-brand-600 shadow'
                : 'text-gray-500 hover:text-brand-600'
            }`}
          >
            登录
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register')
              setError(null)
              setInfo(null)
            }}
            className={`flex-1 rounded-lg py-2 text-sm font-medium transition ${
              mode === 'register'
                ? 'bg-white text-brand-600 shadow'
                : 'text-gray-500 hover:text-brand-600'
            }`}
          >
            注册
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              邮箱
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-200"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              密码
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="至少 6 位"
              className="w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm outline-none transition focus:border-brand-400 focus:ring-2 focus:ring-brand-200"
            />
          </div>

          {error && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
              {error}
            </p>
          )}
          {info && (
            <p className="rounded-lg bg-mint-400/10 px-3 py-2 text-sm text-mint-600">
              {info}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-brand-500 py-2.5 text-sm font-semibold text-white shadow-lg shadow-brand-300 transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? '处理中…' : mode === 'login' ? '登录' : '注册'}
          </button>
        </form>
      </div>
    </div>
  )
}
