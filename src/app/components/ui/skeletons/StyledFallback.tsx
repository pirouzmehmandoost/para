import { memo } from 'react'

interface StyledFallbackProps {
  str?: string
  injectStyle?: string
}
export const StyledFallback = ({ str = '', injectStyle = '' }: StyledFallbackProps) => {
  return (
    <div
      role='status'
      className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-8xl text-header pointer-events-none ${injectStyle}`}
    >
      {str}
    </div>
  )
}

export default memo(StyledFallback)