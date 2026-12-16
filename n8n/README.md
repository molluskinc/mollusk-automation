# n8n-nodes-mollusk

An [n8n](https://n8n.io) community node for the [Mollusk Geocoder API](https://geocoder.mollusk.io/docs): geocode US
addresses, find the address at a coordinate, and get a parcel's boundary and buildings.

[Installation](#installation) · [Credentials](#credentials) · [Operations](#operations) · [Development](#development) ·
[Publishing (owner)](#publishing-owner)

## Installation

Follow n8n's [community nodes installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) and
install `n8n-nodes-mollusk`.

## Credentials

Create an API key in your Mollusk Geocoder dashboard at https://geocoder.mollusk.io, then add a **Mollusk Geocoder API**
credential in n8n and paste the key. n8n checks the key with `GET /v1/usage`, which is not counted.

A test key (`mgk_test_...`) answers from sample data in an invented state ZZ (for example
`10 Main St, Springfield, ZZ 00001`) and is never counted, so you can build a workflow before you use a live key.
Leave **Base URL** as it is.

## Operations

| Operation | API call | Input |
| --- | --- | --- |
| Geocode | `POST /v1/geocode` | A one-line address, or a street with unit, city, county, state and ZIP, or the candidate ID of an AMBIGUOUS answer |
| Reverse Geocode | `POST /v1/reverse` | Latitude, longitude, and optionally Inside Parcel |
| Get Parcel | `GET /v1/parcels/{parcel_id}` | The Parcel ID of a geocode or reverse geocode answer |

With **Simplify** on (the default) each item is the answer's fields (`code`, `accuracy`, `lat`, `lon`, `confidence`,
`address`, `parcel_id`, ...) beside `request_id`, `data_version`, `code_version` and `attribution`. Off, the item is
the response body as the API sent it.

Every answered address or coordinate is one record of your plan, including NO_MATCH and AMBIGUOUS answers; a refused
request is not. Show the `attribution` list wherever you show or pass on the results. The node is usable as an AI
agent tool.

Empty inputs and coordinates out of range are refused before any call is made. API errors (`invalid_key`,
`quota_exceeded`, `rate_limited`, ...) stop the workflow, or become an `error` field on the item when the node's
**On Error** setting continues.

## Compatibility

Built with `@n8n/node-cli` 1.6 and `n8nNodesApiVersion` 1, in n8n's strict mode (no runtime dependencies).

## Development

```sh
npm ci
npm run lint     # n8n's community node ESLint rules (@n8n/node-cli)
npm test         # builds, then runs node --test on test/*.test.js
npm run dev      # runs a local n8n with this node loaded
```

The tests check the requests the node builds (method, path, body, credential) with a stand-in for n8n's execution
context; they make no network calls.

The node is programmatic rather than declarative: the geocode body must carry only the fields that have a value (the
API refuses unknown or conflicting fields), inputs are checked before a record is spent, and the answer is flattened.

## Publishing (owner)

Nothing has been published. These steps need the owner's npm and n8n accounts.

Since May 1 2026 n8n only verifies community nodes published from GitHub Actions with npm provenance. The workflow
`.github/workflows/n8n-publish.yml` at the root of this repository does that when a tag `n8n-vX.Y.Z` is pushed.

1. **npm package name.** Check that `n8n-nodes-mollusk` is still free on npm (`npm view n8n-nodes-mollusk`).
2. **npm trusted publishing.** npm only allows a trusted publisher on a package that exists, so the first version is
   published once by hand or with a token:
   - With a token: create a granular npm access token with publish rights, add it to this repository's Actions
     secrets as `NPM_TOKEN`, then push the tag (step 4). The workflow publishes with provenance.
   - Afterwards, on npmjs.com open the package's settings, add a Trusted Publisher: GitHub Actions, owner
     `molluskinc`, repository `mollusk-automation`, workflow `n8n-publish.yml`. Then delete the `NPM_TOKEN` secret.
   - The workflow needs this repository to be public for provenance (npm refuses provenance from private
     repositories). Make the repository public, or move `n8n/` to a public repository, before the first publish.
3. **Version.** Set `version` in `n8n/package.json`, update `CHANGELOG.md`, commit to `main`.
4. **Publish.** `git tag n8n-v0.1.0 && git push origin n8n-v0.1.0`. The workflow checks that the tag matches
   `package.json`, then lints, builds and runs `npm publish` with provenance (`n8n-node release` in CI mode).
5. **Try it.** In a self-hosted n8n: Settings > Community Nodes > Install > `n8n-nodes-mollusk`. Check the credential
   test with a test key, and each operation.
6. **Verification.** Submit the package for verification through the n8n Creator Portal, as described in
   [Submit community nodes](https://docs.n8n.io/integrations/creating-nodes/deploy/submit-community-nodes/). n8n
   reviews the code, the README and the lint results; a verified node can be installed from the nodes panel,
   including on n8n Cloud.

## License

[MIT](LICENSE)
