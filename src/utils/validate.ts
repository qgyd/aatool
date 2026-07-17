export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

export function isValidFileName(name: string): boolean {
  return /^[^\\/:*?"<>|]+$/.test(name) && name.trim().length > 0
}
