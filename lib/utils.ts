import { clsx, type ClassValue } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

/*
 * The steps of the type scale in tailwind.config.ts. Without their names here
 * tailwind-merge takes text-ui for a colour and drops it beside a real one.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: ["note", "ui", "read", "page", "lead", "head", "title", "name"] }],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
