/**
 * Font size for a headline amount, so long figures like
 * "NPR 1,35,75,245.89" fit a phone screen on one line instead of
 * wrapping or running off the edge. Wider screens always get the full size.
 */
export const headlineAmountClass = (text) => {
  if (text.length <= 12) return "text-3xl";
  if (text.length <= 16) return "text-2xl sm:text-3xl";
  return "text-xl sm:text-3xl";
};
