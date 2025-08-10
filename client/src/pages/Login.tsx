import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../services/api'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const navigate = useNavigate()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    try {
      const { data } = await api.post('/auth/login', { email, password })
      localStorage.setItem('token', data.token)
      navigate('/dashboard')
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Login failed')
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-6">
      <form onSubmit={handleSubmit} className="w-full max-w-sm bg-white shadow p-6 rounded">
        <h2 className="text-xl font-semibold mb-4">Login</h2>
        {error && <div className="text-red-600 text-sm mb-2">{error}</div>}
        <label className="block text-sm mb-1">Email</label>
        <input value={email} onChange={e => setEmail(e.target.value)} type="email" className="w-full border rounded p-2 mb-3" required />
        <label className="block text-sm mb-1">Password</label>
        <input value={password} onChange={e => setPassword(e.target.value)} type="password" className="w-full border rounded p-2 mb-4" required />
        <button className="w-full bg-indigo-600 text-white py-2 rounded">Sign In</button>
        <div className="text-sm mt-3 text-center">
          No account? <Link to="/register" className="text-indigo-600">Register</Link>
        </div>
      </form>
    </div>
  )
}