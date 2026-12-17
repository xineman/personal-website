import sharp from 'sharp';

// CLI-side photo derivation: a raw camera file becomes the WebP the story
// publishes, at the exact dimensions story.json declares. Processing sits
// behind the StorySourceFiles reader rather than inside the pipeline, because
// the browser uploader will do the same job with canvas instead of sharp.
export async function processPhoto(bytes: Uint8Array, width: number, height: number): Promise<Uint8Array> {
  return sharp(bytes)
    .rotate() // apply the camera's EXIF orientation
    .resize({ width, height, fit: 'cover' }) // exact declared size; crop rather than distort
    .webp({ quality: 80 })
    .toBuffer();
}
