import {
  InteractivePhotoKeychain,
  type KeychainPreviewCaptureRef,
} from './InteractivePhotoKeychain';
import type { MugArtworkAdjustment } from './MugArtworkControls';

export type { KeychainPreviewCaptureRef };

interface InteractiveAcrylicMagnetProps {
  active: boolean;
  renderPreview: boolean;
  artwork: string | null;
  adjustment: MugArtworkAdjustment;
  previewCaptureRef: KeychainPreviewCaptureRef;
  onDraggingChange: (dragging: boolean) => void;
}

export function InteractiveAcrylicMagnet(props: InteractiveAcrylicMagnetProps) {
  return <InteractivePhotoKeychain {...props} modelVariant="acrylic-magnet" />;
}
