const NUMBER_FORMAT = new Intl.NumberFormat('en-US')

/** 12345 -> "12,345"; negatives use a typographic minus sign. */
export const fmt = (n) => NUMBER_FORMAT.format(n).replace('-', '−')
