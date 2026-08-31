import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Lumi } from '@/components/domain/Lumi'

export default function NotFound() {
  return (
    <main className="min-h-dvh grid place-items-center px-4">
      <div className="text-center max-w-[28rem]">
        <Lumi size={64} className="mx-auto" />
        <h1 className="text-title-1 text-ink mt-5">That page is not here</h1>
        <p className="text-body text-ink-2 mt-2 text-pretty">
          The link may be old, or from a different account in this browser.
        </p>
        <div className="flex justify-center gap-2 mt-6">
          <Button asChildTo="/today">Go to today</Button>
          <Link to="/" className="inline-flex items-center px-4 min-h-11 text-label text-ink-2 hover:text-ink">
            Back to the start
          </Link>
        </div>
      </div>
    </main>
  )
}
