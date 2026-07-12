import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Generates the next sequential Asset Tag, e.g. AF-0001, AF-0002...
export function formatAssetTag(sequence: number) {
  return `AF-${String(sequence).padStart(4, '0')}`;
}
