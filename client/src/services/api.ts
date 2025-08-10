import axios from 'axios'

const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api'

const instance = axios.create({
  baseURL: baseURL.endsWith('/api') ? baseURL : `${baseURL}/api`
})

export default instance

export function authHeaders() {
  const token = localStorage.getItem('token')
  return {
    headers: {
      Authorization: token ? `Bearer ${token}` : ''
    }
  }
}