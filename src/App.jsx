import { useEffect, useState } from 'react'
import { LoadingScreen } from './components/LoadingScreen.jsx'
import { IntroScreen } from './sections/IntroScreen.jsx'

function App() {
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const timeout = window.setTimeout(() => setIsLoading(false), 500)
    return () => window.clearTimeout(timeout)
  }, [])

  return isLoading ? <LoadingScreen /> : <IntroScreen />
}

export default App
