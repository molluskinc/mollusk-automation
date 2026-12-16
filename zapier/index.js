'use strict';

const authentication = require('./authentication');
const middleware = require('./middleware');
const geocodeAddress = require('./creates/geocode_address');
const reverseGeocode = require('./creates/reverse_geocode');
const findAddress = require('./searches/find_address');
const findParcel = require('./searches/find_parcel');

module.exports = {
  version: require('./package.json').version,
  platformVersion: require('zapier-platform-core').version,

  authentication,
  beforeRequest: [...middleware.befores],
  afterResponse: [...middleware.afters],

  triggers: {},

  searches: {
    [findAddress.key]: findAddress,
    [findParcel.key]: findParcel,
  },

  creates: {
    [geocodeAddress.key]: geocodeAddress,
    [reverseGeocode.key]: reverseGeocode,
  },

  resources: {},
};
