export const MAX_IMAGE_UPLOAD_BYTES = 8 * 1024 * 1024;
export const MAX_STORED_IMAGE_BYTES = 450 * 1024;
const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

/** Validate and resize an admin-selected image before sending it to the backend. */
export async function prepareImageUpload(file: File): Promise<string> {
  if (!IMAGE_TYPES.has(file.type.toLowerCase())) {
    throw new Error('Choose an image in JPG, PNG, or WebP format.');
  }
  if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
    throw new Error('This image is larger than 8 MB. Choose a smaller image and try again.');
  }

  let image: CanvasImageSource;
  let width: number;
  let height: number;
  let cleanup = () => {};

  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file);
    image = bitmap;
    width = bitmap.width;
    height = bitmap.height;
    cleanup = () => bitmap.close();
  } else {
    const objectUrl = URL.createObjectURL(file);
    const element = new Image();
    try {
      await new Promise<void>((resolve, reject) => {
        element.onload = () => resolve();
        element.onerror = () => reject(new Error('This image could not be opened. Try another JPG, PNG, or WebP image.'));
        element.src = objectUrl;
      });
    } catch (error) {
      URL.revokeObjectURL(objectUrl);
      throw error;
    }
    image = element;
    width = element.naturalWidth;
    height = element.naturalHeight;
    cleanup = () => URL.revokeObjectURL(objectUrl);
  }

  try {
    if (!width || !height) throw new Error('This image could not be opened. Try another JPG, PNG, or WebP image.');
    let scale = Math.min(1, 1600 / Math.max(width, height));
    let quality = 0.84;
    for (let attempt = 0; attempt < 14; attempt += 1) {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      const context = canvas.getContext('2d');
      if (!context) throw new Error('This browser could not prepare the image. Try a different image.');
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
      if (!blob) throw new Error('This browser could not prepare the image. Try a different image.');
      if (blob.size <= MAX_STORED_IMAGE_BYTES) {
        return await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('The prepared image could not be read. Try again.'));
          reader.onerror = () => reject(new Error('The prepared image could not be read. Try again.'));
          reader.onabort = () => reject(new Error('Preparing the image was interrupted. Choose it again when you’re ready.'));
          reader.readAsDataURL(blob);
        });
      }
      if (quality > 0.58) quality -= 0.08;
      else {
        scale *= 0.82;
        quality = 0.82;
      }
    }
    throw new Error('This image could not be reduced enough to save. Choose a smaller image and try again.');
  } finally {
    cleanup();
  }
}
