import { Clock } from "lucide-react"

import { formatEventDate, formatEventTime } from "@/lib/dates"
import { useAccurateNow } from "@/hooks/useAccurateNow"
import { Card } from "@/components/ui/card"
import { Footer } from "@/components/Footer"
import { Header } from "@/components/Header"

const STEPS = [
  {
    title: "Open date and time",
    text: "Find the clock setting in your camera's menu.",
  },
  {
    title: "Enter the next minute",
    text: "Set seconds to 00, but don't confirm yet.",
  },
  {
    title: "Confirm on time",
    text: "Press OK when this clock reaches that minute.",
  },
]

/** Time and date in Sweden. Separate, so only this re-renders every second. */
function SwedishClock() {
  const now = useAccurateNow()

  return (
    <>
      {/* role="timer" is not a live region: screen readers read it on request
          only. The size grows with the screen: 68px at 375, 168px at 1400.
          21vw keeps it on the screen when the browser's text size is larger. */}
      <div
        role="timer"
        className="mt-5 text-[min(10.5rem,1.96rem+9.76vw,21vw)] leading-none font-semibold tracking-[-0.02em] whitespace-nowrap tabular-nums md:mt-7"
      >
        {formatEventTime(now, { second: "2-digit" })}
      </div>
      <p className="mt-4 text-lg leading-normal font-medium md:mt-6 md:text-2xl">
        {/* Some browsers put a comma after the weekday */}
        {formatEventDate(now, { weekday: "long", month: "long" }).replace(
          ",",
          ""
        )}
      </p>
    </>
  )
}

export function ClockPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="container flex flex-1 flex-col items-center justify-center gap-9 py-9 md:gap-14 md:py-12">
        <section className="flex flex-col items-center text-center">
          <h1 className="flex items-center gap-2 font-heading text-lg font-semibold text-primary md:text-2xl">
            <Clock className="size-5 md:size-6.5" aria-hidden="true" />
            Swedish time
          </h1>
          <SwedishClock />
          <p className="mt-1.5 text-sm text-muted-foreground md:text-base">
            Same as Norway and Denmark
          </p>
          <p className="mt-7 max-w-77.5 text-[1.0625rem] leading-normal text-balance md:mt-10 md:max-w-180 md:text-xl">
            Set your camera clock to this time before the show, so your photos
            get the right riders.
          </p>
        </section>

        <section className="flex w-full max-w-260 flex-col gap-3.5 lg:gap-5">
          <h2 className="font-heading text-lg font-semibold lg:text-center lg:text-xl">
            How to set it
          </h2>
          <ol className="grid gap-2.5 lg:grid-cols-3 lg:gap-4">
            {STEPS.map(({ title, text }, index) => (
              <li key={title} className="flex">
                <Card className="flex-1 flex-row items-start gap-3.5 p-4 lg:p-5">
                  <span
                    className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/9 font-bold text-primary"
                    aria-hidden="true"
                  >
                    {index + 1}
                  </span>
                  <div className="flex flex-col gap-1">
                    <h3 className="text-[0.9375rem] leading-[1.4] font-bold">
                      {title}
                    </h3>
                    <p className="leading-normal text-muted-foreground">
                      {text}
                    </p>
                  </div>
                </Card>
              </li>
            ))}
          </ol>
        </section>
      </main>
      <Footer />
    </div>
  )
}
