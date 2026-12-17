import { LayoutDashboard, Vault, PlusCircle, Search, BookOpen, Gift, ArrowLeftRight } from 'lucide-react'

export type Page = 'summary' | 'vaults' | 'create' | 'inherit' | 'swap' | 'release' | 'howto'

export const NAV: { id: Page; label: string; icon: typeof Vault; badge?: string }[] = [
  { id: 'summary', label: 'Dashboard',    icon: LayoutDashboard },
  { id: 'vaults',  label: 'Vaults',       icon: Vault },
  { id: 'create',  label: 'Create',       icon: PlusCircle },
  { id: 'inherit', label: 'Inheritance',  icon: Gift },
  { id: 'swap',    label: 'Swap',         icon: ArrowLeftRight, badge: 'New' },
  { id: 'release', label: 'Lookup',       icon: Search },
  { id: 'howto',   label: 'How it works', icon: BookOpen },
]
