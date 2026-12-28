// Request values can be any type; anything but a string counts as empty.
export const text = (value) => (typeof value === 'string' ? value.trim() : '')
