import { Link } from 'react-router-dom'
import { LogoMark } from '../components/ui/Logo.tsx'

export default function NotFoundPage() {
  return (
    <div className="grid min-h-full place-items-center bg-ink-50 p-6 text-center">
      <div>
        <LogoMark className="mx-auto h-14 w-14" />
        <h1 className="mt-6 text-3xl font-bold">This aisle doesn’t exist</h1>
        <p className="mt-2 text-ink-500">The page you are looking for has moved or never existed.</p>
        <Link to="/" className="btn-primary mt-6">Back to main menu</Link>
      </div>
    </div>
  )
}
