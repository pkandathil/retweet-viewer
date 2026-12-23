/**
 * Picks the data source for the API routes. Server only: it reads the API key,
 * so keep it out of anything the browser imports.
 */
import { createLogger } from "./logger";
import { createSocialDataSource } from "./socialdata";
import { mockSource, type RetweetersSource } from "./source";

const log = createLogger("source");
let socialData: { apiKey: string; source: RetweetersSource } | null = null;
let loggedMock = false;

/**
 * SocialData when SOCIALDATA_API_KEY is set. Otherwise the mock source in
 * development and tests; in production a missing key is an error rather than
 * fake data.
 */
export function getSource(): RetweetersSource {
  const apiKey = process.env.SOCIALDATA_API_KEY?.trim();
  if (apiKey) {
    // One source per key, so its cache lasts across requests.
    if (socialData?.apiKey !== apiKey) {
      socialData = { apiKey, source: createSocialDataSource(apiKey) };
      log.info("using SocialData");
    }
    return socialData.source;
  }
  if (process.env.NODE_ENV === "production") throw new Error("SOCIALDATA_API_KEY is not set");
  if (!loggedMock) {
    loggedMock = true;
    log.info("SOCIALDATA_API_KEY not set: using mock data");
  }
  return mockSource;
}
