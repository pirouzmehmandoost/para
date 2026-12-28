export const EPSILON_10e2: number = 10e-2 // 0.1
export const EPSILON_10e3: number = 10e-3 // 0.01
export const EPSILON_3e3: number = 3e-3 // 0.003
export const EPSILON_10e4: number = 10e-4 // 0.001
export const EPSILON_1e7: number = 1e-7 // 0.0000001

export function wrapNumber(value: number, min: number, max: number): number {
  const range: number = max - min
  return ((((value - min) % range) + range) % range) + min
}

export const angleDelta = (a: number, b: number): number => {
  return Math.atan2(Math.sin(a - b), Math.cos(a - b))
}