const configuredSiteUrl = process.env.SITE_URL?.trim();

export const SITE_URL = configuredSiteUrl ? new URL(configuredSiteUrl) : undefined;
