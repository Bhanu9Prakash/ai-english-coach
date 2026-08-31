import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Page } from '@/components/domain/AppShell'
import { SkillProfile } from '@/components/domain/SkillProfile'
import { useStore } from '@/store/useStore'

export default function CommunicationProfile() {
  const navigate = useNavigate()
  const data = useStore((s) => s.data)
  const diagnostic = data.assessment?.resultScores ?? null

  return (
    <Page
      title="Communication profile"
      description="Twenty-two dimensions, each estimated independently. A single overall level would hide the one thing that matters most — the distance between what you understand and what you produce."
      action={<Button variant="secondary" onClick={() => navigate('/progress')}>Back to progress</Button>}
    >
      <div className="max-w-[46rem]">
        {data.profile.headlineInsight && (
          <Card tone="accent" className="p-5 mb-8">
            <p className="text-overline uppercase tracking-[0.08em] text-[var(--primary-soft-ink)] opacity-80 mb-2">
              What this profile says about you
            </p>
            <p className="text-body-lg text-ink text-pretty">{data.profile.headlineInsight}</p>
            {data.profile.interpretation && (
              <p className="text-body text-ink-2 mt-3 text-pretty">{data.profile.interpretation}</p>
            )}
          </Card>
        )}

        <SkillProfile skills={data.skills} compareTo={diagnostic} />

        <Card className="p-5 mt-8">
          <h2 className="text-title-3 text-ink mb-2">How these are calculated</h2>
          <p className="text-body text-ink-2 text-pretty">
            Every estimate updates by weighted average whenever you produce language — the weight
            scales with how much evidence the sample carries, so a ninety-second monologue moves
            speaking fluency far more than one multiple-choice item does. Old values are never
            overwritten; each update is appended, which is why the diagnostic marker above still
            exists months later.
          </p>
          <p className="text-body text-ink-2 mt-3 text-pretty">
            Difficulty adapts per dimension, aiming to keep you succeeding roughly 70–85% of the
            time. When a skill drops back to easier material, nothing on this screen treats it as
            a failure.
          </p>
        </Card>
      </div>
    </Page>
  )
}
