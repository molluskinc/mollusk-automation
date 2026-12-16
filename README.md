# Mollusk Geocoder automation integrations

No-code integrations for the [Mollusk Geocoder API](https://geocoder.mollusk.io/docs): geocode US addresses, find the
address at a coordinate, and get a parcel's boundary and buildings from automation platforms.

| Directory | Platform | Contents |
| --- | --- | --- |
| [`n8n/`](n8n) | n8n | Community node package `n8n-nodes-mollusk`: credential, node with Geocode, Reverse Geocode, Get Parcel |
| [`zapier/`](zapier) | Zapier | Platform CLI app: API key auth; actions Geocode Address, Reverse Geocode; searches Find Address Location, Find Parcel |
| [`make/`](make) | Make | Custom app (Apps SDK local layout): connection; modules Geocode an Address, Reverse Geocode, Get a Parcel, Get Usage, Make an API Call |

All three use the same API: an API key as `Authorization: Bearer <key>`, checked with `GET /v1/usage`. A test key
(`mgk_test_...`) answers from sample data in an invented state ZZ and is never counted. Every answered address or
coordinate is one record of the plan. Answers carry an `attribution` list to show wherever results are shown or passed
on.

Each directory has its own README with tests and the owner's publishing steps. CI (`.github/workflows/ci.yml`) runs the
lint, schema checks and tests of all three on every push; none of them calls the API.

`assets/` holds the logo as SVG, for the icons each platform asks for.

## License

[MIT](LICENSE)
