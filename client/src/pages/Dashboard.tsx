import { useEffect, useState } from 'react'
import api, { authHeaders } from '../services/api'

type Asset = { id: string; path: string; filename: string }

type Project = {
  id: string
  title: string
  description: string
  url?: string
  tags?: string[]
  assets: Asset[]
}

export default function Dashboard() {
  const [projects, setProjects] = useState<Project[]>([])
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [url, setUrl] = useState('')
  const [tags, setTags] = useState('')
  const [files, setFiles] = useState<FileList | null>(null)
  const [error, setError] = useState('')
  const [aiLoading, setAiLoading] = useState(false)

  async function load() {
    try {
      const { data } = await api.get('/projects', authHeaders())
      setProjects(data)
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to load projects')
    }
  }

  useEffect(() => { load() }, [])

  async function createProject(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    try {
      const form = new FormData()
      form.append('metadata', JSON.stringify({
        title, description, url: url || undefined, tags: tags ? tags.split(',').map(t => t.trim()).filter(Boolean) : undefined
      }))
      if (files) Array.from(files).forEach(f => form.append('files', f))
      await api.post('/projects', form, authHeaders())
      setTitle(''); setDescription(''); setUrl(''); setTags(''); setFiles(null)
      await load()
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to create project')
    }
  }

  async function del(id: string) {
    await api.delete(`/projects/${id}`, authHeaders())
    await load()
  }

  async function enhance() {
    if (!description) return
    setAiLoading(true)
    try {
      const { data } = await api.post('/ai/enhance', { text: description, tone: 'professional' }, authHeaders())
      setDescription(data.improved)
    } catch (err: any) {
      setError(err?.response?.data?.error || 'AI failed')
    } finally {
      setAiLoading(false)
    }
  }

  return (
    <div className="min-h-screen p-6 bg-gray-50">
      <div className="max-w-5xl mx-auto">
        <h1 className="text-2xl font-bold mb-4">Dashboard</h1>
        {error && <div className="text-red-600 text-sm mb-3">{error}</div>}

        <form onSubmit={createProject} className="bg-white shadow p-4 rounded mb-8 grid gap-3">
          <h2 className="font-semibold">Create Project</h2>
          <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Title" className="border rounded p-2" required />
          <textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Description" className="border rounded p-2" rows={4} required />
          <div className="flex gap-2">
            <input value={url} onChange={e => setUrl(e.target.value)} placeholder="Project URL (optional)" className="border rounded p-2 flex-1" />
            <input value={tags} onChange={e => setTags(e.target.value)} placeholder="tags comma separated" className="border rounded p-2 flex-1" />
          </div>
          <input type="file" multiple onChange={e => setFiles(e.target.files)} />
          <div className="flex gap-2">
            <button type="button" onClick={enhance} disabled={aiLoading} className="px-3 py-2 border rounded">
              {aiLoading ? 'Enhancing…' : 'AI Enhance Description'}
            </button>
            <button className="px-4 py-2 bg-indigo-600 text-white rounded">Create</button>
          </div>
        </form>

        <div className="grid gap-4">
          {projects.map(p => (
            <div key={p.id} className="bg-white shadow p-4 rounded">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="font-semibold text-lg">{p.title}</h3>
                  <p className="text-gray-600 whitespace-pre-wrap">{p.description}</p>
                  {p.url && <a href={p.url} target="_blank" className="text-indigo-600 text-sm">{p.url}</a>}
                </div>
                <button onClick={() => del(p.id)} className="px-3 py-1 text-sm bg-red-600 text-white rounded">Delete</button>
              </div>
              {p.assets?.length > 0 && (
                <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-2">
                  {p.assets.map(a => (
                    <a key={a.id} href={a.path} target="_blank" className="block border rounded p-2 text-sm truncate">{a.filename}</a>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}