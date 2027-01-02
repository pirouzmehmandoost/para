import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  cacheComponents: true,
  experimental: {
    agentFeedback: true,
  },
  partialPrefetching: true,
  transpilePackages: [
    "@react-three/fiber",
    "@react-three/drei",
    "@react-three/postprocessing"
  ]
}

export default nextConfig
