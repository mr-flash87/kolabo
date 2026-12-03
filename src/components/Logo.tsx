export default function Logo({ light = false, size = 32 }: { light?: boolean; size?: number }) {
  return (
    <span className="inline-flex items-center gap-2">
      <img src="/favicon.svg" alt="" style={{ width: size, height: size }} className="drop-shadow-[0_6px_14px_rgba(35,91,247,.35)]" />
      <span className={`text-[1.35rem] font-extrabold tracking-tight ${light ? 'text-white' : 'text-ink dark:text-white'}`}>kolabo</span>
    </span>
  )
}
