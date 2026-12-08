import { useRef, useState, type ChangeEvent } from 'react';
import { Pencil, RotateCcw, Trash2, X } from 'lucide-react';
import type { MugArtworkAdjustment } from './MugArtworkControls';

interface KeychainArtworkControlsProps {
  active: boolean;
  artwork: string | null;
  adjustment: MugArtworkAdjustment;
  itemLabel?: string;
  artworkSummaryLabel?: string;
  emptyInsertDescription?: string;
  onArtworkChange: (artwork: string | null) => void;
  onAdjustmentChange: (adjustment: MugArtworkAdjustment) => void;
}

const MAX_ARTWORK_BYTES = 5 * 1024 * 1024;
const ACCEPTED_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const ACCEPTED_EXTENSIONS = /\.(png|jpe?g|webp)$/i;

export function KeychainArtworkControls({
  active,
  artwork,
  adjustment,
  itemLabel = 'photo keychain',
  artworkSummaryLabel = 'Rounded insert crop',
  emptyInsertDescription = 'the transparent tinted insert',
  onArtworkChange,
  onAdjustmentChange,
}: KeychainArtworkControlsProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState(false);
  const [feedback, setFeedback] = useState('');

  const openFilePicker = () => {
    if (!active) return;
    setFeedback('');
    inputRef.current?.click();
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;

    const supportedType = ACCEPTED_TYPES.has(file.type) || ACCEPTED_EXTENSIONS.test(file.name);
    if (!supportedType) {
      setFeedback('Choose a PNG, JPG, JPEG, or WEBP image.');
      return;
    }
    if (file.size > MAX_ARTWORK_BYTES) {
      setFeedback('Artwork must be 5 MB or smaller.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        setFeedback('This image could not be opened. Try another file.');
        return;
      }
      onArtworkChange(reader.result);
      onAdjustmentChange({ horizontal: 0, vertical: 0, zoom: 1 });
      setEditing(false);
      setFeedback('Artwork added as a preview.');
    };
    reader.onerror = () => setFeedback('This image could not be opened. Try another file.');
    reader.onabort = () => setFeedback('Reading this image was interrupted. Choose it again when you’re ready.');
    reader.readAsDataURL(file);
  };

  const setValue = (key: keyof MugArtworkAdjustment, value: number) => {
    onAdjustmentChange({ ...adjustment, [key]: value });
  };

  return (
    <div className="mug-artwork-controls keychain-artwork-controls" aria-busy={false}>
      <input
        ref={inputRef}
        className="sr-only"
        type="file"
        accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
        onChange={handleFileChange}
        disabled={!active}
        aria-label={`Choose ${itemLabel} artwork`}
      />

      {!artwork ? (
        <button
          type="button"
          className="mug-artwork-controls__upload"
          onClick={openFilePicker}
          disabled={!active}
          aria-label={`Upload ${itemLabel} artwork`}
        >
          <span>Upload artwork</span>
          <small>PNG, JPG, WEBP · up to 5 MB</small>
        </button>
      ) : (
        <div className="mug-artwork-controls__editor">
          <div className="mug-artwork-controls__summary">
            <div className="mug-artwork-controls__thumbnail-wrap">
              <img className="mug-artwork-controls__thumbnail" src={artwork} alt={`Uploaded ${itemLabel} artwork preview`} />
            </div>
            <div className="mug-artwork-controls__summary-copy">
              <span className="mug-artwork-controls__eyebrow">Artwork preview</span>
              <span className="mug-artwork-controls__summary-note">{artworkSummaryLabel}</span>
            </div>
            <div className="mug-artwork-controls__actions">
              <button type="button" onClick={() => setEditing((open) => !open)} disabled={!active} aria-expanded={editing} aria-label={editing ? 'Close artwork adjustments' : 'Edit artwork placement'}>
                {editing ? <X size={16} aria-hidden="true" /> : <Pencil size={16} aria-hidden="true" />}
                <span>{editing ? 'Close' : 'Edit'}</span>
              </button>
              <button type="button" onClick={openFilePicker} disabled={!active} aria-label={`Replace ${itemLabel} artwork`}>
                <RotateCcw size={15} aria-hidden="true" />
                <span>Replace</span>
              </button>
              <button
                type="button"
                className="mug-artwork-controls__remove"
                onClick={() => {
                  onArtworkChange(null);
                  onAdjustmentChange({ horizontal: 0, vertical: 0, zoom: 1 });
                  setEditing(false);
                  setFeedback(`Artwork removed. Showing ${emptyInsertDescription}.`);
                }}
                disabled={!active}
                aria-label={`Remove ${itemLabel} artwork`}
              >
                <Trash2 size={15} aria-hidden="true" />
              </button>
            </div>
          </div>

          {editing && (
            <div className="mug-artwork-controls__sliders">
              <p className="mug-artwork-controls__eyebrow">Adjust image</p>
              <label className="mug-artwork-controls__range">
                <span>Horizontal</span>
                <input
                  type="range"
                  min={-50}
                  max={50}
                  step={1}
                  value={adjustment.horizontal}
                  onChange={(event) => setValue('horizontal', Number(event.currentTarget.value))}
                  disabled={!active}
                  aria-label={`Adjust ${itemLabel} artwork horizontal position`}
                />
                <output>{adjustment.horizontal}</output>
              </label>
              <label className="mug-artwork-controls__range">
                <span>Vertical</span>
                <input
                  type="range"
                  min={-50}
                  max={50}
                  step={1}
                  value={adjustment.vertical}
                  onChange={(event) => setValue('vertical', Number(event.currentTarget.value))}
                  disabled={!active}
                  aria-label={`Adjust ${itemLabel} artwork vertical position`}
                />
                <output>{adjustment.vertical}</output>
              </label>
              <label className="mug-artwork-controls__range">
                <span>Zoom</span>
                <input
                  type="range"
                  min={1}
                  max={2.5}
                  step={0.05}
                  value={adjustment.zoom}
                  onChange={(event) => setValue('zoom', Number(event.currentTarget.value))}
                  disabled={!active}
                  aria-label={`Adjust ${itemLabel} artwork zoom`}
                />
                <output>{adjustment.zoom.toFixed(2)}×</output>
              </label>
            </div>
          )}
        </div>
      )}

      {feedback && (
        <p className="mug-artwork-controls__feedback" role="status" aria-live="polite">
          {feedback}
        </p>
      )}
    </div>
  );
}
