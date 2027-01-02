'use client'

import { catchError } from 'next/error'
import type { ErrorInfo } from 'next/error'

const SceneErrorFallback = (_props: object, _errorInfo: ErrorInfo) => {
  return (
    <div className='flex flex-col h-full w-full justify-center gap-y-20 items-center text-center text-8xl text-body'>
      <div className='flex w-full justify-evenly px-20 text-animation text-9xl'>
        <span>W</span>
        <span>o</span>
        <span>o</span>
        <span>p</span>
        <span>s</span>
        <span>i</span>
        <span>e</span>
        <span>s</span>
        <span>
          <div className='animate-rotation-z [animation-delay:1s] ease-out'>!</div>
        </span>
      </div>
      <div className='animate-rotation-z'>
        <div className='text-7xl transform-3d perspective-distant perspective-origin-left origin-left animate-spin-slow'>
          An error occurred.
        </div>
      </div>
    </div>
  )
}

export default catchError(SceneErrorFallback)