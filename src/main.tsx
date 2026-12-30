import '@fontsource/mukta/400.css'
import '@fontsource/mukta/600.css'
import '@fontsource/mukta/700.css'
import './index.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { createBrowserRouter, RouterProvider } from 'react-router'
import Layout from './components/Layout'
import AccountPage from './pages/AccountPage'
import AuthPage from './pages/AuthPage'
import BusinessPage from './pages/BusinessPage'
import EditorPage from './pages/EditorPage'
import InvoicesPage from './pages/InvoicesPage'
import NotFound from './pages/NotFound'
import TaxPage from './pages/TaxPage'
import { makeStore, start } from './store'

const store = makeStore()
start(store)

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <InvoicesPage /> },
      { path: '/invoices/:id', element: <EditorPage /> }, // the id "new" starts a new invoice
      { path: '/tax', element: <TaxPage /> },
      { path: '/business', element: <BusinessPage /> },
      { path: '/login', element: <AuthPage key="login" mode="login" /> },
      { path: '/signup', element: <AuthPage key="signup" mode="signup" /> },
      { path: '/account', element: <AccountPage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}><RouterProvider router={router} /></Provider>
  </StrictMode>,
)
