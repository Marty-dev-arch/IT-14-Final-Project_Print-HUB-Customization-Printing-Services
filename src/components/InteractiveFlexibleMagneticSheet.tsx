import {
  InteractivePhotoKeychain,
  type KeychainPreviewCaptureRef,
} from './InteractivePhotoKeychain';
import type { MugArtworkAdjustment } from './MugArtworkControls';

export type { KeychainPreviewCaptureRef };

interface InteractiveFlexibleMagneticSheetProps {
  active: boolean;
  renderPreview: boolean;
  artwork: string | null;
  adjustment: MugArtworkAdjustment;
  previewCaptureRef: KeychainPreviewCaptureRef;
  onDraggingChange: (dragging: boolean) => void;
}

export function InteractiveFlexibleMagneticSheet(props: InteractiveFlexibleMagneticSheetProps) {
  return <InteractivePhotoKeychain {...props} modelVariant="flexible-sheet" />;
}
