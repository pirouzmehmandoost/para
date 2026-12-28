import { useEffect } from 'react'

interface LoadingFallbackProps {
  onLoadingChange: (loading: boolean) => void
}
// Signal the DOM overlay from Suspense without creating a nested React root via Html.
const LoadingFallback = ({ onLoadingChange }: LoadingFallbackProps) => {
  useEffect(() => {
    onLoadingChange(true)
    return () => onLoadingChange(false)
  }, [onLoadingChange])

  return null
}

export default LoadingFallback