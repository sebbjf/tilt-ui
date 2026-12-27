import * as React from "react"
import { quietRetry } from "@/hooks/quiet-retry"

const ERROR_FOR = 3000

/** A choice that shows at once and is saved behind. If saving fails twice it goes back to the last one that worked. */
export function useSavedPick(defaultValue: string, save?: (id: string, signal: AbortSignal) => unknown) {
  const [value, setValue] = React.useState(defaultValue)
  const [status, setStatus] = React.useState<"idle" | "pending" | "failed">("idle")
  const saved = React.useRef(defaultValue)
  const request = React.useRef<AbortController>(undefined)
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined)

  React.useEffect(
    () => () => {
      request.current?.abort()
      request.current = undefined
      clearTimeout(timer.current)
    },
    [],
  )

  async function pick(next: string) {
    if (next === value) return
    clearTimeout(timer.current)
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setValue(next)
    setStatus("pending")
    try {
      await quietRetry(() => save?.(next, controller.signal), controller.signal)
      if (request.current !== controller) return
      saved.current = next
      setStatus("idle")
    } catch {
      if (request.current !== controller) return
      setValue(saved.current)
      setStatus("failed")
      timer.current = setTimeout(() => setStatus("idle"), ERROR_FOR)
    }
  }

  return { value, status, pick }
}
