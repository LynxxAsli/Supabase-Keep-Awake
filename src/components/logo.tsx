import { cn } from "@/lib/utils"

/** The mark: a dot (the little data) inside a ring (the database it keeps awake). Takes the text colour. */
export function Mark({ className }: { className?: string }) {
  return (
    <span className={cn("relative grid size-8 place-items-center rounded-[10px] bg-foreground text-background", className)} aria-hidden>
      <span className="absolute size-[62%] rounded-full border-[1.5px] border-background/35" />
      <span className="size-[28%] rounded-full bg-background" />
    </span>
  )
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <Mark />
      <span className="font-heading text-[0.95rem] leading-none font-semibold tracking-tight">
        Sending Little Data<span className="text-muted-foreground">.</span>
      </span>
    </span>
  )
}
