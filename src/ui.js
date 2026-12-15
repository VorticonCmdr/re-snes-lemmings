import {
  createElement,
  Layers,
  PersonStanding,
  Mountain,
  Image,
  Palette,
  Type,
  Piano,
  Telescope,
  Music2,
  AudioLines,
  Waves,
  Star,
  Cpu,
  Search,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Upload,
  Grid2x2,
  List,
  Users,
  Timer,
  Target,
  ArrowDownWideNarrow,
  Check,
  Plus,
  Minus,
  X,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  Download,
  Menu,
  Keyboard,
  Grid3x3,
  Repeat2,
  Info,
  Square,
  File,
} from 'lucide'
const icons = {
  Layers,
  PersonStanding,
  Mountain,
  Image,
  Palette,
  Type,
  Piano,
  Telescope,
  Music2,
  AudioLines,
  Waves,
  Star,
  Cpu,
  Search,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Upload,
  Grid2x2,
  List,
  Users,
  Timer,
  Target,
  ArrowDownWideNarrow,
  Check,
  Plus,
  Minus,
  X,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  Download,
  Menu,
  Keyboard,
  Grid3x3,
  Repeat2,
  Info,
  Square,
  File,
}
export const $ = (s) => document.querySelector(s)
export const $$ = (s) => Array.from(document.querySelectorAll(s))
export const icon = (name, size = 18) =>
  createElement(icons[name], { width: size, height: size, 'stroke-width': 1.8, 'aria-hidden': true })
    .outerHTML
export const esc = (t) =>
  String(t)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
export const btn = (name, label, act, cl = '') =>
  `<button data-act="${act}" aria-label="${esc(label)}" title="${esc(label)}" class="icon ${cl}">${icon(name)}</button>`
let timeout
export function notify(msg) {
  clearTimeout(timeout)
  const el = $('#notice')
  el.innerText = msg
  el.classList.add('show')
  timeout = setTimeout(() => el.classList.remove('show'), 3500)
}
export const duration = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0')
export function download(blob, name) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name.replaceAll('/', '-')
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 8000)
}
