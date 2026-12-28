import { createBrowserRouter, Navigate, RouterProvider } from 'react-router'
import Layout from './components/Layout.jsx'
import Article from './pages/news/Article.jsx'
import AuthForm from './pages/accounts/AuthForm.jsx'
import Category from './pages/news/Category.jsx'
import Editions from './pages/editions/Editions.jsx'
import ForgotPassword from './pages/accounts/ForgotPassword.jsx'
import Home from './pages/news/Home.jsx'
import Newspaper from './pages/editions/Newspaper.jsx'
import NotFound from './pages/NotFound.jsx'
import Pay from './pages/membership/Pay.jsx'
import Read from './pages/editions/Read.jsx'
import Profile from './pages/accounts/Profile.jsx'
import ResetPassword from './pages/accounts/ResetPassword.jsx'

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/category/:slug', element: <Category /> },
      { path: '/news/:id', element: <Article /> },
      { path: '/newspaper', element: <Newspaper /> },
      { path: '/read/:slug', element: <Read /> },
      { path: '/editions', element: <Editions /> },
      { path: '/login', element: <AuthForm key="login" mode="login" /> },
      { path: '/register', element: <AuthForm key="register" mode="register" /> },
      { path: '/forgot-password', element: <ForgotPassword /> },
      { path: '/reset-password', element: <ResetPassword /> },
      { path: '/profile', element: <Profile /> },
      { path: '/pay/:id', element: <Pay /> },
      // Earlier addresses of /newspaper
      { path: '/read', element: <Navigate to="/newspaper" replace /> },
      { path: '/subscribe', element: <Navigate to="/newspaper" replace /> },
      { path: '*', element: <NotFound /> },
    ],
  },
])

export default function App() {
  return <RouterProvider router={router} />
}
