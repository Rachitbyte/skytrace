const photoCache = new Map();

export async function getAircraftPhoto(hex) {
  if (!hex || hex === 'Unknown') return null;
  if (photoCache.has(hex)) return photoCache.get(hex);
  try {
    const res = await fetch(`https://api.planespotters.net/pub/photos/hex/${hex.trim()}`);
    if (!res.ok) { photoCache.set(hex, null); return null; }
    const data = await res.json();
    const photo = data.photos?.[0];
    if (!photo) { photoCache.set(hex, null); return null; }
    const result = {
      url: photo.thumbnail_large?.src || photo.thumbnail?.src || null,
      photographer: photo.photographer || null,
      link: photo.link || null
    };
    photoCache.set(hex, result);
    return result;
  } catch {
    photoCache.set(hex, null);
    return null;
  }
}
