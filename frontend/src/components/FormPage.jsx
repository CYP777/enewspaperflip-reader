import { useId } from 'react'
import { SITE } from '../lib/news.js'

export function FormPage({ title, children }) {
  return (
    <section className="mx-auto my-6 max-w-[420px]">
      <title>{`${title} | ${SITE}`}</title>
      <h1>{title}</h1>
      {children}
    </section>
  )
}

export function Form(props) {
  return <form className="mt-5 mb-6 grid gap-[18px]" {...props} />
}

// `inside` sits at the right edge of the input, `children` go below it.
export function Field({ label, hint, inside, children, ...input }) {
  const id = useId()
  return (
    <div className="grid gap-1">
      <label htmlFor={id} className="font-bold">{label}</label>
      <div className="relative">
        <input
          id={id}
          aria-describedby={hint && `${id}-hint`}
          className={`w-full rounded-sm border border-[#7d8a82] bg-white py-2.5 pl-3 [font:inherit] text-inherit focus-visible:border-brand focus-visible:outline-1 focus-visible:outline-offset-0 focus-visible:outline-brand read-only:bg-tint read-only:text-muted [&::-ms-reveal]:hidden ${inside ? 'pr-12' : 'pr-3'}`}
          {...input}
        />
        {inside}
      </div>
      {hint && <small id={`${id}-hint`} className="text-muted">{hint}</small>}
      {children}
    </div>
  )
}
