import { Link } from "react-router-dom"

import { Button } from "@/components/ui/button"

export default function NotFoundPage() {
  return (
    <section className="rise mx-auto grid max-w-xl place-items-center px-5 py-28 text-center">
      <div className="hatch mb-8 grid size-28 place-items-center rounded-[28px]">
        <span className="font-heading text-4xl font-semibold">404</span>
      </div>
      <h1 className="text-3xl font-semibold">This page is fast asleep.</h1>
      <p className="mt-3 text-muted-foreground">Unlike your Supabase project, soon. Let's go somewhere that exists.</p>
      <Button asChild className="mt-8">
        <Link to="/">Back home</Link>
      </Button>
    </section>
  )
}
