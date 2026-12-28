/**
 * Derive the Neon "database URL" (HTTPS, no credentials, no query params)
 * from the Data API URL. This is the single URL `@neon/neon-js` `createClient`
 * expects; the SDK derives the Auth and Data API URLs from it automatically.
 *
 *   Data API URL: https://ep-xxx.apirest.<region>.aws.neon.tech/<db>/rest/v1
 *   Database URL: https://ep-xxx.<region>.aws.neon.tech/<db>
 *
 * i.e. drop the ".apirest." host label and the trailing "/rest/v1" path.
 */
export function databaseUrlFromDataApiUrl(dataApiUrl: string): string {
  return dataApiUrl
    .replace(".apirest.", ".")
    .replace(/\/rest\/v1\/?$/, "");
}
