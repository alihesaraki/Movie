// Smaller poster file from Amazon's CDN (faster download).
export const smallPosterUrl = url => url.replace(/\._V1_[^/]*$/, '._V1_UX300.jpg');

// Uploaded posters are cropped to the card's 2:3 shape and shrunk, so every stored poster fits its box
// exactly and stays small in the database. 300px wide is sharp enough for a ~150px card on a 2x screen.
const POSTER_ASPECT_RATIO = 2 / 3;      // width / height, same as --poster-ratio in style.css
const MAX_POSTER_WIDTH = 300;
const POSTER_JPEG_QUALITY = 0.85;
const POSTER_BACKGROUND = '#22222b';    // shows through transparent PNG/WebP areas (JPEG has no alpha)

// The largest centered rectangle of the source image that has the poster's proportions.
export function centeredCropRect(imageWidth, imageHeight) {
  const sourceAspectRatio = imageWidth / imageHeight;
  const cropWidth = sourceAspectRatio > POSTER_ASPECT_RATIO ? imageHeight * POSTER_ASPECT_RATIO : imageWidth;
  const cropHeight = sourceAspectRatio > POSTER_ASPECT_RATIO ? imageHeight : imageWidth / POSTER_ASPECT_RATIO;
  return { x: (imageWidth - cropWidth) / 2, y: (imageHeight - cropHeight) / 2, width: cropWidth, height: cropHeight };
}

export function shrinkImage(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      if (!image.naturalWidth || !image.naturalHeight) { reject(new Error('unreadable-image')); return; }
      const crop = centeredCropRect(image.naturalWidth, image.naturalHeight);
      const outputWidth = Math.min(MAX_POSTER_WIDTH, Math.round(crop.width));   // never upscale a small image
      const outputHeight = Math.round(outputWidth / POSTER_ASPECT_RATIO);
      const canvas = document.createElement('canvas');
      canvas.width = outputWidth; canvas.height = outputHeight;
      const context = canvas.getContext('2d');
      context.fillStyle = POSTER_BACKGROUND;
      context.fillRect(0, 0, outputWidth, outputHeight);
      context.imageSmoothingQuality = 'high';
      context.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, outputWidth, outputHeight);
      resolve(canvas.toDataURL('image/jpeg', POSTER_JPEG_QUALITY));
    };
    image.onerror = () => { URL.revokeObjectURL(objectUrl); reject(new Error('unreadable-image')); };
    image.src = objectUrl;
  });
}

const IMAGE_LOAD_TIMEOUT_MS = 15000;

// Loads an image so it can be drawn on a canvas that is later exported (CORS mode keeps the canvas untainted).
// Resolves to the image, or null when it cannot be loaded (blocked by CORS, 404, timeout, ...).
export function loadImageForCanvas(url) {
  return new Promise(resolve => {
    const image = new Image();
    const timer = setTimeout(() => finish(null), IMAGE_LOAD_TIMEOUT_MS);
    function finish(result) { clearTimeout(timer); image.onload = image.onerror = null; resolve(result); }
    image.crossOrigin = 'anonymous';
    image.referrerPolicy = 'no-referrer';
    image.onload = () => finish(image.naturalWidth ? image : null);
    image.onerror = () => finish(null);
    image.src = url;
  });
}
