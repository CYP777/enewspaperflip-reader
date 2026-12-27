import { createBrowserRouter, RouterProvider } from 'react-router'
import Layout from './Layout.jsx'
import Article from './pages/Article.jsx'
import AuthForm from './pages/AuthForm.jsx'
import Category from './pages/Category.jsx'
import Editions from './pages/Editions.jsx'
import ForgotPassword from './pages/ForgotPassword.jsx'
import Home from './pages/Home.jsx'
import NotFound from './pages/NotFound.jsx'
import PickEdition from './pages/PickEdition.jsx'
import Read from './pages/Read.jsx'
import ResetPassword from './pages/ResetPassword.jsx'
import Subscribe from './pages/Subscribe.jsx'

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/category/:slug', element: <Category /> },
      { path: '/news/:id', element: <Article /> },
      { path: '/read', element: <PickEdition /> },
      { path: '/read/:slug', element: <Read /> },
      { path: '/editions', element: <Editions /> },
      { path: '/login', element: <AuthForm key="login" mode="login" /> },
      { path: '/register', element: <AuthForm key="register" mode="register" /> },
      { path: '/forgot-password', element: <ForgotPassword /> },
      { path: '/reset-password', element: <ResetPassword /> },
      { path: '/subscribe', element: <Subscribe /> },
      { path: '*', element: <NotFound /> },
    ],
  },
])

export default function App() {
  return <RouterProvider router={router} />
}
