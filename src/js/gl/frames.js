/* =========================================================================
   Frame grabber — pulls stills out of the brand film so the showcase uses
   real footage instead of placeholder art. Same-origin, so the canvas never
   taints. Any failure resolves to null and callers fall back to the
   procedural treatment.
   ========================================================================= */

const cache = new Map();

function loadVideo(src) {
  if (cache.has(src)) return cache.get(src);

  const p = new Promise((resolve, reject) => {
    const v = document.createElement('video');
    v.src = src;
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    v.crossOrigin = 'anonymous';

    const onReady = () => {
      if (!v.videoWidth) return reject(new Error('no video dimensions'));
      resolve(v);
    };

    v.addEventListener('loadeddata', onReady, { once: true });
    v.addEventListener('error', () => reject(new Error('video load failed')), { once: true });
    setTimeout(() => reject(new Error('video load timed out')), 12000);
  });

  cache.set(src, p);
  return p;
}

function seek(video, time) {
  return new Promise((resolve, reject) => {
    const onSeeked = () => {
      video.removeEventListener('seeked', onSeeked);
      resolve();
    };
    video.addEventListener('seeked', onSeeked);
    setTimeout(() => {
      video.removeEventListener('seeked', onSeeked);
      reject(new Error('seek timed out'));
    }, 5000);
    video.currentTime = Math.min(time, Math.max(0, (video.duration || 1) - 0.1));
  });
}

/**
 * @returns {Promise<Array<HTMLCanvasElement|null>>} one canvas per requested
 *   fraction (0..1 of the clip), or null where the grab failed.
 */
export async function grabFrames(src, fractions, { width = 900 } = {}) {
  let video;
  try {
    video = await loadVideo(src);
  } catch (err) {
    console.warn('[frames]', err.message);
    return fractions.map(() => null);
  }

  const height = Math.round((width * video.videoHeight) / video.videoWidth);
  const out = [];

  for (const f of fractions) {
    try {
      await seek(video, (video.duration || 1) * f);
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      canvas.getContext('2d').drawImage(video, 0, 0, width, height);
      out.push(canvas);
    } catch {
      out.push(null);
    }
  }

  return out;
}
