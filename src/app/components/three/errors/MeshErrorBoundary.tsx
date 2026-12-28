'use client'

import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'

interface MeshErrorBoundaryProps {
  name: string // identifies the model in the log message
  children: ReactNode
}

interface MeshErrorBoundaryState {
  hasError: boolean
}

// Use inside <Canvas>, around one model component. The fallback must stay null
// (or three.js elements): DOM elements are not valid inside <Canvas>.
export default class MeshErrorBoundary extends Component<MeshErrorBoundaryProps, MeshErrorBoundaryState> {
  state: MeshErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): MeshErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error(`MeshErrorBoundary: "${this.props.name}" was removed from the scene.`, error, info.componentStack)
  }

  render(): ReactNode {
    return this.state.hasError ? null : this.props.children
  }
}