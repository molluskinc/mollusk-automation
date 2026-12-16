# Mollusk Geocoder for Zapier

A [Zapier Platform CLI](https://github.com/zapier/zapier-platform/tree/main/packages/cli) integration for the
[Mollusk Geocoder API](https://geocoder.mollusk.io/docs), built on `zapier-platform-core` 19.

## What it does

| Kind | Key | Label | API call |
| --- | --- | --- | --- |
| Action | `geocode_address` | Geocode Address | `POST /v1/geocode` |
| Action | `reverse_geocode` | Reverse Geocode | `POST /v1/reverse` |
| Search | `find_address` | Find Address Location | `POST /v1/geocode`; NO_MATCH, AMBIGUOUS, UNSUPPORTED and BAD_ADDRESS are "not found" |
| Search | `find_parcel` | Find Parcel | `GET /v1/parcels/{parcel_id}`; 404 is "not found" |

**Authentication** is an API key (custom auth). The key goes in `Authorization: Bearer ...` on every request; the
connection is tested with `GET /v1/usage` (not counted) and labelled with the plan.

Outputs are flat: the answer's fields (`code`, `accuracy`, `lat`, `lon`, `confidence`, `address`, `parcel_id`, ...)
beside `request_id`, `data_version`, `code_version`, `attribution`, and `attribution_text` (the attribution list as one
line, for Zaps that show results). Find Parcel adds `building_count` and `geometry_json` (the boundary as GeoJSON text).

Errors keep the API's message and request ID. 401 and 403 mark the connection as expired; 429 is a throttle error that
Zapier retries after `Retry-After`; other errors carry the API's error code. Empty inputs and coordinates out of range
are refused before any call.

Every answered address or coordinate is one record of the user's plan, including NO_MATCH and AMBIGUOUS answers (so a
Find Address Location that finds nothing still counts).

## Development

```sh
npm ci
npm run validate   # the app definition against Zapier's schema (offline part of `zapier validate`)
npm test           # jest + nock through zapier.createAppTester; no network calls
```

## Publishing (owner)

Nothing has been registered or pushed. These steps need the owner's Zapier developer account.

1. Install the CLI and log in: `npm install -g zapier-platform-cli`, then `zapier login` (in `zapier/`).
2. Register the integration once: `zapier register "Mollusk Geocoder"`. This writes `.zapierapprc` with the app ID;
   commit it.
3. Check: `zapier validate` (schema plus Zapier's style checks, which need the login) and `zapier test`.
4. Push a private version: `zapier push`. It builds the zip from this directory and uploads version 1.0.0.
5. In the developer platform (developer.zapier.com) for the integration, fill in what the CLI does not carry: the
   256x256 PNG logo (from `assets/mollusk.svg` at the root of this repository), description, homepage
   (https://geocoder.mollusk.io), category, and the intended audience.
6. Try it in a private Zap with a test key (`mgk_test_...`, sample data in the invented state ZZ), then with a live key.
   `zapier invite` shares the private version with testers.
7. To make it public, submit it for review in the developer platform (Publishing). Zapier reviews the integration
   against its publishing requirements and may ask for a test account for its reviewers; give them a test key or a
   key on an internal account, never a customer's. Later versions: bump `version` in `package.json`, `zapier push`,
   then `zapier promote <version>` and `zapier migrate` when ready.

## License

[MIT](LICENSE)
