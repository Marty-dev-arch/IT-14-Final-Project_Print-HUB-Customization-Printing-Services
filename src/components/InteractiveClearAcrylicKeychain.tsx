import {
  InteractivePhotoKeychain,
  type KeychainPreviewCaptureRef,
} from './InteractivePhotoKeychain';
import type { MugArtworkAdjustment } from './MugArtworkControls';

export type { KeychainPreviewCaptureRef };

interface InteractiveClearAcrylicKeychainProps {
  active: boolean;
  renderPreview: boolean;
  artwork: string | null;
  adjustment: MugArtworkAdjustment;
  previewCaptureRef: KeychainPreviewCaptureRef;
  onDraggingChange: (dragging: boolean) => void;
}

export function InteractiveClearAcrylicKeychain(props: InteractiveClearAcrylicKeychainProps) {
  return <InteractivePhotoKeychain {...props} modelVariant="clear-acrylic" />;
}
