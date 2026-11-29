
'use client'

import { useEffect, useState } from 'react'
import Header from '@/components/Header'
import BottomNav, { Tab } from '@/components/BottomNav'
import HomeScreen from '@/components/HomeScreen'
import PricesScreen from '@/components/PricesScreen'
import GroupsScreen from '@/components/GroupsScreen'
import MarketScreen from '@/components/MarketScreen'
import ProfileScreen from '@/components/ProfileScreen'
import { CropId } from '@/lib/data'
import { Lang, tr } from '@/lib/i18n'
import { useLocal } from '@/lib/useLocal'
import { supabase } from '@/lib/supabase'

export default function Page() {
  const [tab, setTab] = useState<Tab>('home')
  const [crop, setCrop] = useState<CropId>('onion')
  const [lang, setLang] = useLocal<Lang>('ml_lang_v2', 'en')
  const [dark, setDark] = useLocal<boolean>('ml_dark_v2', false)
  const [priceSubTab, setPriceSubTab] = useState<'cmp' | 'calc'>('cmp')
  const [toast, setToast] = useState<string | null>(null)

  const [authReady, setAuthReady] = useState(false)
  const [authenticated, setAuthenticated] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authLoading, setAuthLoading] = useState(false)
  const [authError, setAuthError] = useState('')
  const [authMessage, setAuthMessage] = useState('')

  useEffect(() => {
    let mounted = true

    supabase.auth.getSession().then(({ data }) => {
      if (mounted) {
        setAuthenticated(!!data.session)
        setAuthReady(true)
      }
    })

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setAuthenticated(!!session)
        setAuthReady(true)
      }
    )

    return () => {
      mounted = false
      listener.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
  }, [dark])

  const notify = (msg: string) => {
    setToast(msg)
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2600)
  }

  async function handleAuth() {
    setAuthError('')
    setAuthMessage('')

    if (!email.trim() || !password) {
      setAuthError('Enter your email and password.')
      return
    }

    if (password.length < 6) {
      setAuthError('Password must be at least 6 characters.')
      return
    }

    setAuthLoading(true)

    try {
      if (authMode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        })

        if (error) throw error

        if (!data.session) {
          setAuthMessage('Account created! Check your email to confirm your account.')
        } else {
          setAuthMessage('Account created successfully!')
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })

        if (error) throw error
      }
    } catch (err: any) {
      setAuthError(err.message || 'Authentication failed.')
    } finally {
      setAuthLoading(false)
    }
  }

  async function handleSignOut() {
    const { error } = await supabase.auth.signOut()

    if (error) {
      notify(error.message)
      return
    }

    setTab('home')
    notify('Signed out successfully.')
  }

  if (!authReady) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-paper text-muted">
        Loading MandiMitra...
      </div>
    )
  }

  if (!authenticated) {
    return (
      <div className="min-h-[100dvh] bg-paper flex items-center justify-center p-5">
        <div className="w-full max-w-[390px] card !p-6">
          <div className="text-center mb-6">
            <div className="text-3xl mb-2">🌾</div>
            <h1 className="text-2xl font-extrabold text-forest">
              MandiMitra
            </h1>
            <p className="text-sm text-muted mt-1">
              Your trusted companion for smarter farming.
            </p>
          </div>

          <h2 className="text-xl font-extrabold mb-1">
            {authMode === 'login' ? 'Welcome back' : 'Create your account'}
          </h2>

          <p className="text-xs text-muted mb-5">
            {authMode === 'login'
              ? 'Sign in to access your farmer dashboard.'
              : 'Join MandiMitra and connect with local farmers.'}
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              handleAuth()
            }}
            className="space-y-3"
          >
            <div>
              <label className="lbl">Email address</label>
              <input
                className="inp"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="lbl">Password</label>
              <input
                className="inp"
                type="password"
                placeholder="At least 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={6}
                required
              />
            </div>

            {authError && (
              <p className="text-sm text-red-500">{authError}</p>
            )}

            {authMessage && (
              <p className="text-sm text-forest">{authMessage}</p>
            )}

            <button
              type="submit"
              className="btn w-full justify-center !py-3"
              disabled={authLoading}
            >
              {authLoading
                ? 'Please wait...'
                : authMode === 'login'
                  ? 'Sign In'
                  : 'Create Account'}
            </button>
          </form>

          <div className="text-center text-sm text-muted mt-5">
            {authMode === 'login'
              ? "Don't have an account?"
              : 'Already have an account?'}

            <button
              className="font-bold text-forest ml-1"
              onClick={() => {
                setAuthMode(authMode === 'login' ? 'signup' : 'login')
                setAuthError('')
                setAuthMessage('')
              }}
            >
              {authMode === 'login' ? 'Sign Up' : 'Sign In'}
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-[100dvh] w-full bg-paper flex justify-center sm:py-4">
      <div className="w-full max-w-[430px] h-[100dvh] sm:h-[844px] sm:rounded-[32px] sm:border sm:border-line sm:shadow-float overflow-hidden flex flex-col bg-paper relative">
        <Header
          lang={lang}
          setLang={setLang}
          sub={tab === 'home' ? 'Mulshi, Pune District' : tr(lang, tab)}
          dark={dark}
          setDark={setDark}
        />

        <main className="flex-1 overflow-auto relative">
          {tab === 'home' && (
            <HomeScreen
              lang={lang}
              crop={crop}
              setCrop={setCrop}
              onDetails={(openCalc) => {
                setPriceSubTab(openCalc ? 'calc' : 'cmp')
                setTab('prices')
              }}
            />
          )}

          {tab === 'prices' && (
            <PricesScreen
              lang={lang}
              crop={crop}
              setCrop={setCrop}
              initialSubTab={priceSubTab}
            />
          )}

          {tab === 'groups' && (
            <GroupsScreen lang={lang} crop={crop} notify={notify} />
          )}

          {tab === 'market' && (
            <MarketScreen lang={lang} notify={notify} />
          )}

          {tab === 'profile' && (
            <>
              <ProfileScreen
                lang={lang}
                setLang={setLang}
                notify={notify}
              />

              <div className="p-4">
                <button
                  className="btn-o w-full justify-center"
                  onClick={handleSignOut}
                >
                  Sign Out
                </button>
              </div>
            </>
          )}
        </main>

        {toast && (
          <div className="pointer-events-none absolute bottom-20 inset-x-4 z-[900] flex justify-center">
            <div className="bg-[#0f3d24] text-white text-xs font-bold px-4 py-2.5 rounded-full shadow-float">
              {toast}
            </div>
          </div>
        )}

        <BottomNav tab={tab} setTab={setTab} lang={lang} />
      </div>
    </div>
  )
}
