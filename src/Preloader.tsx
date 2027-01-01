export default function Preloader() {
  return (
    <div className="app-preloader" role="status">
      <img src="/blokvale-mark.webp" alt="" width={72} height={72} />
      <span>Loading Blokvale…</span>
      <span className="app-preloader-track" aria-hidden="true" />
    </div>
  )
}
