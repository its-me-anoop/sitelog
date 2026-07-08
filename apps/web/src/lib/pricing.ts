/**
 * Single source of truth for SiteLog's public pricing, per docs/design/landing-page.md §6.7
 * and docs/PRD.md §5.12 (BIL-1). Any copy that quotes a price, trial length, or worked
 * multi-site example should read from here rather than hardcoding a string.
 */

export const PRICE_PER_SITE_GBP = 39;

export const TRIAL_DAYS = 30;

export const CURRENCY_SYMBOL = "£";

export const formattedPricePerSite = `${CURRENCY_SYMBOL}${PRICE_PER_SITE_GBP}`;

/** Worked example used in the pricing section's explanatory copy (§6.7). */
export const multiSiteExample = {
  siteCount: 3,
  get totalGBP() {
    return this.siteCount * PRICE_PER_SITE_GBP;
  },
};

export const SIGNUP_HREF = "/signup";
export const LOGIN_HREF = "/login";
