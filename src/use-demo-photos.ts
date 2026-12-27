import { useEffect, useState, useSyncExternalStore } from 'react'
import { getNetwork, onNetwork, request } from './fake-server'

/** The photos of a demo, as the pretend server hands them out. Remount the gallery with `network` as its key. */
export function useDemoPhotos<Photo extends { src: string }>(photos: Photo[]) {
  const network = useSyncExternalStore(onNetwork, getNetwork, getNetwork)
  const [arrived, setArrived] = useState(false)
  useEffect(() => {
    if (network !== 'Slow') return
    let gone = false
    void request().then(() => gone || setArrived(true))
    return () => {
      gone = true
      setArrived(false)
    }
  }, [network])
  if (network === 'Works' || (network === 'Slow' && arrived)) return { network, photos }
  // With no address a photo waits. With an empty file it breaks.
  return { network, photos: photos.map((photo) => ({ ...photo, src: network === 'Fails' ? 'data:,' : (undefined as unknown as string) })) }
}
