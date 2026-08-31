import { forwardRef, useId, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { cn } from './cn'

const base =
  'w-full bg-[var(--surface-2)] border border-[var(--border)] rounded-[var(--radius-sm)] ' +
  'px-3.5 py-2.5 text-ink placeholder:text-ink-3 ' +
  'transition-colors duration-[var(--dur-2)] ' +
  'hover:border-[var(--border-strong)] focus:bg-[var(--surface)] ' +
  'disabled:opacity-55 disabled:cursor-not-allowed'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  hint?: string
  error?: string
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, error, className, id, ...rest },
  ref,
) {
  const auto = useId()
  const inputId = id ?? auto
  return (
    <div className="w-full">
      {label && (
        <label htmlFor={inputId} className="block text-label font-medium text-ink mb-1.5">
          {label}
        </label>
      )}
      <input
        ref={ref}
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={hint || error ? `${inputId}-desc` : undefined}
        className={cn(base, 'min-h-11', error && 'border-[var(--critical)]', className)}
        {...rest}
      />
      {(hint || error) && (
        <p
          id={`${inputId}-desc`}
          className={cn('text-caption mt-1.5', error ? 'text-[var(--critical)]' : 'text-ink-3')}
          role={error ? 'alert' : undefined}
        >
          {error ?? hint}
        </p>
      )}
    </div>
  )
})

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string
  hint?: string
  error?: string
  /** Learner language is set at body-lg — it is the content, not the chrome. */
  learner?: boolean
  counter?: { words: number; target?: number }
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, hint, error, learner, counter, className, id, ...rest },
  ref,
) {
  const auto = useId()
  const inputId = id ?? auto
  return (
    <div className="w-full">
      {label && (
        <label htmlFor={inputId} className="block text-label font-medium text-ink mb-1.5">
          {label}
        </label>
      )}
      <textarea
        ref={ref}
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={hint || error ? `${inputId}-desc` : undefined}
        className={cn(
          base,
          'resize-y min-h-28 leading-relaxed learner-text',
          learner && 'text-body-lg',
          error && 'border-[var(--critical)]',
          className,
        )}
        {...rest}
      />
      <div className="flex items-start justify-between gap-3 mt-1.5">
        {(hint || error) && (
          <p
            id={`${inputId}-desc`}
            className={cn('text-caption', error ? 'text-[var(--critical)]' : 'text-ink-3')}
            role={error ? 'alert' : undefined}
          >
            {error ?? hint}
          </p>
        )}
        {counter && (
          <p className="text-caption text-ink-3 tabular ml-auto shrink-0">
            {counter.words} {counter.words === 1 ? 'word' : 'words'}
            {counter.target ? ` · ${counter.target} suggested` : ''}
          </p>
        )}
      </div>
    </div>
  )
})
