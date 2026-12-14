export const easings = {
  linear: t => t,
  cubicOut: t => 1 - Math.pow(1 - t, 3),
  cubicInOut: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
}

/**
 * Drive a value from 0 to 1 over time. Returns a stop function.
 */
export function tween ({ duration = 280, easing = easings.cubicOut, onUpdate, onComplete }) {
  if (typeof requestAnimationFrame !== 'function') {
    onUpdate(1)
    if (onComplete) onComplete()
    return () => {}
  }

  const start = performance.now()
  let frame = 0
  let stopped = false

  const step = now => {
    if (stopped) return

    const progress = duration <= 0 ? 1 : Math.min(1, (now - start) / duration)
    onUpdate(easing(progress))

    if (progress < 1) {
      frame = requestAnimationFrame(step)
    } else if (onComplete) {
      onComplete()
    }
  }

  frame = requestAnimationFrame(step)

  return () => {
    stopped = true
    cancelAnimationFrame(frame)
  }
}
