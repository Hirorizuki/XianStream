export type ClassValue =
  | string
  | number
  | boolean
  | undefined
  | null
  | ClassValue[]
  | Record<string, boolean | undefined | null>;

function flattenClass(input: ClassValue, out: string[]): void {
  if (!input) return;

  if (typeof input === "string" || typeof input === "number") {
    out.push(String(input));
    return;
  }

  if (Array.isArray(input)) {
    for (const item of input) {
      flattenClass(item, out);
    }
    return;
  }

  if (typeof input === "object") {
    for (const [key, value] of Object.entries(input)) {
      if (value) {
        out.push(key);
      }
    }
  }
}

export function cn(...inputs: ClassValue[]): string {
  const classes: string[] = [];
  for (const input of inputs) {
    flattenClass(input, classes);
  }
  return classes.join(" ");
}
