import { lazy, Suspense, useRef, useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import type { KeychainPreviewCaptureRef } from './InteractiveAcrylicMagnet';
import type { MugArtworkAdjustment } from './MugArtworkControls';
import { KeychainArtworkControls } from './KeychainArtworkControls';
import type { ChatDraftPayload } from '../types/domain';
import { useDeferredPreview } from '../hooks/useDeferredPreview';
import { ThreePreviewPlaceholder } from './ThreePreviewPlaceholder';

const InteractiveAcrylicMagnet = lazy(() =>
  import('./InteractiveAcrylicMagnet').then((module) => ({ default: module.InteractiveAcrylicMagnet })),
);

interface AcrylicMagnetProductCardProps {
  active: boolean;
  renderPreview: boolean;
  onDraggingChange: (dragging: boolean) => void;
  onRequest: (draft: ChatDraftPayload) => void;
  requestButtonLabel: string;
}

const DEFAULT_ADJUSTMENT: MugArtworkAdjustment = { horizontal: 0, vertical: 0, zoom: 1 };

export function AcrylicMagnetProductCard({ active, renderPreview, onDraggingChange, onRequest, requestButtonLabel }: AcrylicMagnetProductCardProps) {
  const [artwork, setArtwork] = useState<string | null>(null);
  const [adjustment, setAdjustment] = useState(DEFAULT_ADJUSTMENT);
  const previewCaptureRef = useRef<KeychainPreviewCaptureRef['current']>(null);
  const loadPreview = useDeferredPreview(active && renderPreview);

  const requestMagnet = () => {
    const preview = previewCaptureRef.current?.();
    const artworkDetails = artwork
      ? `Uploaded artwork preview attached. Image position: horizontal ${adjustment.horizontal}, vertical ${adjustment.vertical}; zoom ${adjustment.zoom.toFixed(2)}×.`
      : 'No custom artwork uploaded; showing the neutral light print area.';

    onRequest({
      text: `Personalized acrylic magnet — ₱54 each\n2.7 × 3.5 in · clear acrylic.\nFull-color front · black magnetic back.\n${artworkDetails}\nShowcase artwork is a preview and will be confirmed with the shop before printing.`,
      imageDataUrl: preview ?? artwork ?? undefined,
      quantity: 1,
      serviceNames: ['Refrigerator Magnets'],
    });
  };

  return (
    <article className="keychain-product-card acrylic-magnet-product-card" aria-label="Custom acrylic magnet product card">
      <div className="keychain-product-card__preview-wrap acrylic-magnet-product-card__preview-wrap">
        {loadPreview ? (
          <Suspense fallback={<ThreePreviewPlaceholder imageSrc="/services/refrigerator-magnets.jpg" loading />}>
            <InteractiveAcrylicMagnet
              active={active}
              renderPreview={loadPreview}
              artwork={artwork}
              adjustment={adjustment}
              previewCaptureRef={previewCaptureRef}
              onDraggingChange={onDraggingChange}
            />
          </Suspense>
        ) : <ThreePreviewPlaceholder imageSrc="/services/refrigerator-magnets.jpg" loading={false} />}
        <span className="mug-product-card__preview-label" aria-hidden="true">
          <Sparkles size={13} aria-hidden="true" />
          CUSTOM MAGNET PREVIEW
        </span>
        <span className="mug-product-card__drag-hint" aria-hidden="true">
          Drag to rotate
        </span>

        <div className="keychain-product-card__details mug-product-card__details">
          <div className="mug-product-card__heading-row">
            <div className="mug-product-card__title-wrap">
              <p className="mug-product-card__eyebrow">CLEAR ACRYLIC · FULL COLOR</p>
              <h2>Personalized acrylic magnet.</h2>
            </div>
            <p className="mug-product-card__price"><span>Price</span> ₱54</p>
          </div>

          <p className="keychain-product-card__specs">2.7 × 3.5 in · clear acrylic.</p>
          <p className="keychain-product-card__specs">Full-color front · black magnetic back.</p>

          <div className="mug-product-card__actions">
            <KeychainArtworkControls
              active={active}
              artwork={artwork}
              adjustment={adjustment}
              itemLabel="acrylic magnet"
              artworkSummaryLabel="Rounded front print"
              emptyInsertDescription="the neutral light print area"
              onArtworkChange={setArtwork}
              onAdjustmentChange={setAdjustment}
            />
            <button
              type="button"
              className="mug-product-card__request"
              onClick={requestMagnet}
              disabled={!active}
              aria-label="Request this custom acrylic magnet"
            >
              <span>{requestButtonLabel}</span>
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </div>
          <p className="mug-product-card__preview-note">Artwork is a preview and will be confirmed with the shop before printing.</p>
        </div>
      </div>
    </article>
  );
}
