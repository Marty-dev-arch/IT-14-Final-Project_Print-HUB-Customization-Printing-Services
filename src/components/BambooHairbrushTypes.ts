export type BambooHairbrushPlacement = 'front-handle' | 'back-handle' | 'brush-head';

export interface BambooHairbrushEngraving {
  text: string;
  placement: BambooHairbrushPlacement;
  fontFamily: string;
  fontSize: number;
  horizontal: number;
  vertical: number;
}
