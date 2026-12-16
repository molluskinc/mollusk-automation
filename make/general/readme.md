# Mollusk Geocoder

Geocode US addresses, find the address at a coordinate, and get a parcel's boundary and buildings with the
[Mollusk Geocoder API](https://geocoder.mollusk.io/docs).

## Connect

Create an API key in your Mollusk Geocoder dashboard at https://geocoder.mollusk.io and paste it into a new
connection. A test key (`mgk_test_...`) answers from sample data in an invented state ZZ and is never counted, so you
can build a scenario before you use a live key.

## Modules

- **Geocode an Address**: a one-line address, or a street with city, county, state or ZIP, or the candidate ID of an
  AMBIGUOUS answer. Returns the point, its accuracy, the matched address and, when known, the parcel ID.
- **Reverse Geocode**: the nearest address to a latitude and longitude, or with Inside parcel an address of the parcel
  at the point.
- **Get a Parcel**: the boundary and the buildings of a parcel, by the Parcel ID of a geocode answer.
- **Get Usage**: the records used and left this month. Not counted.
- **Make an API Call**: any other call of the API, such as the bulk endpoints.

Every answered address or coordinate is one record of your plan, including NO_MATCH and AMBIGUOUS answers.
Answers carry an attribution list; show it wherever you show or pass on the results.
