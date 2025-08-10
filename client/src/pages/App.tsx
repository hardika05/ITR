import { Link } from 'react-router-dom'

export default function App() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-gray-50">
      <h1 className="text-3xl font-bold mb-4">Portfolio Generator</h1>
      <p className="text-gray-600 mb-6 text-center max-w-xl">
        Create and manage your portfolio projects. Enhance descriptions with AI.
      </p>
      <div className="flex gap-3">
        <Link to="/login" className="px-4 py-2 bg-indigo-600 text-white rounded">Login</Link>
        <Link to="/register" className="px-4 py-2 border border-indigo-600 text-indigo-600 rounded">Register</Link>
        <Link to="/dashboard" className="px-4 py-2 border border-gray-300 text-gray-700 rounded">Dashboard</Link>
      </div>
    </div>
  )
}