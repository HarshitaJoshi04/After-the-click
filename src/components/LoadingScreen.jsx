export function LoadingScreen() {
  return (
    <div className="loading-screen min-h-svh bg-ink" role="status" aria-label="Loading experience">
      <span className="loading-screen__wordmark">AFTER THE CLICK.</span>
      <span className="loading-screen__track" aria-hidden="true">
        <span className="loading-screen__progress" />
      </span>
      <span className="loading-screen__caption">A MOMENT, PLEASE</span>
    </div>
  )
}
