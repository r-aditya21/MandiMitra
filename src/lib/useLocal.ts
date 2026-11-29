'use client'
import { useEffect, useState } from 'react'

export function useLocal<T>(key: string, init: T) {
  const [v, s] = useState<T>(init)
  useEffect(() => {
    try {
      const x = localStorage.getItem(key)
      if (x) s(JSON.parse(x))
    } catch {}
  }, [key])

  const set = (n: T | ((p: T) => T)) =>
    s((p) => {
      const nv = typeof n === 'function' ? (n as (p: T) => T)(p) : n
      try {
        localStorage.setItem(key, JSON.stringify(nv))
      } catch {}
      return nv
    })

  return [v, set] as const
}
