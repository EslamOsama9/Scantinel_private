import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Toaster } from 'sonner'
import App from './App'
import { installDemoApi } from './demo/demoApi'
import { api, sessionStore } from './lib/api'
import { AuthProvider } from './lib/auth'
import { useTheme } from './lib/theme'
import './index.css'

// Scans, findings and websites are example data in this version; only accounts use the real API.
installDemoApi(api, () => sessionStore.getUser())

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 10_000,
    },
  },
})

function ThemedToaster() {
  const [theme] = useTheme()
  return <Toaster theme={theme} position="top-right" richColors closeButton />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <App />
          <ThemedToaster />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
)
