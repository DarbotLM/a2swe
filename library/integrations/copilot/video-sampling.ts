/** Keep FFmpeg's expression parser depth logarithmic even at the 120-frame cap. */
export function frameSelectionExpression(indices: number[]): string {
  if (!indices.length || indices.length > 120 || indices.some(n => !Number.isSafeInteger(n) || n < 0))
    throw new Error('invalid_video_frame_indices');
  const tree = (values: number[]): string => values.length === 1 ? `eq(n,${values[0]})`
    : `(${tree(values.slice(0, Math.floor(values.length / 2)))}+${tree(values.slice(Math.floor(values.length / 2)))})`;
  return tree(indices);
}

export const MAX_VIDEO_DURATION_SECONDS = 4 * 60 * 60;
