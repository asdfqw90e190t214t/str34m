export {};

declare global {
  interface Math {
    /**
     * Clamps a number between a minimum and maximum value.
     */
    clamp(value: number, min: number, max: number): number;
  }
}