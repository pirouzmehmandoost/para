export type KeysOfType<T, ValueType> = {
  [K in keyof T]-?: T[K] extends ValueType | null | undefined ? K : never
}[keyof T]