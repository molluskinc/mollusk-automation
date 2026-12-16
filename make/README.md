# Mollusk Geocoder for Make

A [Make](https://www.make.com) custom app for the [Mollusk Geocoder API](https://geocoder.mollusk.io/docs), in the
local development layout of Make's Apps SDK (the "Make Apps Editor" VS Code extension): `makecomapp.json` lists every
component and the IMLJSON files that make it up.

## Contents

| Path | What |
| --- | --- |
| `makecomapp.json` | The manifest: general code files, components, origins (empty until the owner adds one) |
| `general/base.iml.jsonc` | Base URL `https://geocoder.mollusk.io`, the Bearer header, error handling, log sanitising |
| `general/groups.json` | Module groups in the scenario editor |
| `general/readme.md` | The app's description shown in Make |
| `connections/molluskApiKey/` | API key connection (basic), tested with `GET /v1/usage`, labelled with the plan |
| `modules/geocodeAddress/` | Action **Geocode an Address**: `POST /v1/geocode` (one line, parts, or candidate ID) |
| `modules/reverseGeocode/` | Action **Reverse Geocode**: `POST /v1/reverse` |
| `modules/getParcel/` | Action **Get a Parcel**: `GET /v1/parcels/{parcel_id}` |
| `modules/getUsage/` | Action **Get Usage**: `GET /v1/usage` (not counted) |
| `modules/makeApiCall/` | Universal **Make an API Call**, limited to paths under the base URL, as Make's review requires |

Each module has `api.iml.jsonc` (communication), `parameters.iml.jsonc` (mappable parameters), `interface.iml.jsonc`
(output) and `samples.iml.jsonc`. There are no RPCs and no webhooks: every input is a value the user maps (no list to
load from the API), and the API sends no events. Errors map to Make error types: 401/403
`InvalidAccessTokenError`, 402 `OutOfSpaceError`, 429 `RateLimitError`, 503 `ConnectionError`.

## Checks

```sh
npm ci
npm test            # schema and cross-file checks, then request-shape tests
npm run validate    # the schema and cross-file checks alone
```

`scripts/validate.js` checks `makecomapp.json` and each code file against the JSON schemas that Make's VS Code extension
uses (fetched from `integromat/vscode-apps-sdk` at a pinned commit, not copied here), and checks what the schemas
cannot: referenced files exist, connection and group references resolve, `{{ }}` balance, sample keys are in the
interface, module URLs are paths. It does not run IML: the expressions are checked only in Make.

## Import and publish (owner)

Nothing has been created in Make. These steps need the owner's Make account.

1. **Create the app.** In Make: Custom apps (or "My apps") > Create a new app. Name `mollusk-geocoder` (the app ID is
   derived from it), label "Mollusk Geocoder", theme colour `#0D5C59`, language English, audience Global. Upload a
   512x512 PNG icon made from `assets/mollusk.svg` at the root of this repository.
2. **API token.** In Make: Profile > API access > Add token, with the scopes `sdk-apps:read` and `sdk-apps:write`.
3. **VS Code.** Install the "Make Apps Editor" extension (`Integromat.apps-sdk`) and add an environment for your Make
   zone (for example `us1.make.com`) with that token.
4. **Origin.** Add an origin to `makecomapp.json` (the extension offers a template on the first deploy):

   ```json
   "origins": [
     {
       "label": "Make production",
       "baseUrl": "https://us1.make.com/api",
       "appId": "<the app id from step 1>",
       "appVersion": 1,
       "apikeyFile": ".secrets/apikey"
     }
   ]
   ```

   Put the token in `make/.secrets/apikey` (ignored by git). Use your own zone in `baseUrl`.
5. **Deploy.** Open `make/` as the workspace, right-click `makecomapp.json` > Deploy to Make. When asked how to pair
   components, create new ones. The universal module may need to be created in the Make UI first as type "Universal"
   (subtype REST) and then paired, if the extension cannot create that type.
6. **Try it.** In a scenario: add a connection with a test key (`mgk_test_...`, sample data in the invented state ZZ),
   run each module, check the outputs and the errors (a wrong key, a bad parcel ID).
7. **Share and publish.** In the app's settings: Publish makes it usable by anyone with the invite link. To list it
   for all Make users, Request review; Make checks the app against its review guidelines (a universal module with a
   relative path, sanitised logs, labels and help, samples, a test account). Give the reviewers a test key or a key on
   an internal account, never a customer's.

## License

[MIT](LICENSE)
