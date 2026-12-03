import { useEffect, useState } from 'react'
import { supabase } from './supabase'

export type PublicSettings = {
  frais_entreprise_pct: number
  commission_influenceur_pct: number
  retrait_min: number
  prix_min: number
  delai_validation_h: number
  maintenance: boolean
  inscriptions_ouvertes: boolean
  annonce: string | null
  annonce_type: 'info' | 'alerte' | 'succes'
}

// Valeurs par défaut, remplacées dès que les réglages sont chargés
export const SETTINGS: PublicSettings = {
  frais_entreprise_pct: 5, commission_influenceur_pct: 10, retrait_min: 1000, prix_min: 1000,
  delai_validation_h: 72, maintenance: false, inscriptions_ouvertes: true, annonce: null, annonce_type: 'info',
}

let loaded: Promise<PublicSettings> | null = null
const listeners = new Set<() => void>()

export function loadSettings(force = false) {
  if (!loaded || force) {
    loaded = Promise.resolve(supabase.rpc('public_settings')).then(({ data }) => {
      if (data) Object.assign(SETTINGS, data, {
        frais_entreprise_pct: Number(data.frais_entreprise_pct),
        commission_influenceur_pct: Number(data.commission_influenceur_pct),
      })
      listeners.forEach((l) => l())
      return SETTINGS
    }).catch(() => SETTINGS)
  }
  return loaded
}

export function useSettings() {
  const [, setN] = useState(0)
  useEffect(() => {
    const l = () => setN((n) => n + 1)
    listeners.add(l)
    loadSettings()
    return () => { listeners.delete(l) }
  }, [])
  return SETTINGS
}

export const pct = (n: number) => `${String(n).replace('.', ',')} %`
