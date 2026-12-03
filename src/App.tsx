import '@theme/base.css'
import { StrictMode } from 'react'
import { createBrowserRouter, createHashRouter, RouterProvider } from 'react-router'
import { routes } from './routes'
import { publicConfig } from './config/public'
import { installErrorReporting } from '@lib/errorReport'

// 錯誤監測：網頁上沒接住的錯誤回報給後端（只在 http 模式）
installErrorReporting()

// basename：部署到 GitHub Pages 時網址在 /PersonaAI/ 底下；本機是 /
const router = publicConfig.routerMode === 'hash'
  ? createHashRouter(routes)
  : createBrowserRouter(routes, { basename: import.meta.env.BASE_URL })

export default function App() {
  return <StrictMode><RouterProvider router={router} /></StrictMode>
}
