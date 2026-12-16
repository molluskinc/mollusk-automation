'use strict';
// Checks the app definition against Zapier's schema offline, the check that
// `zapier validate` runs before its style checks (which need a Zapier login).
const schemaTools = require('zapier-platform-core/src/tools/schema');
const App = require('../index');

const errors = schemaTools.validateApp(schemaTools.prepareApp(App));
if (errors.length) {
  for (const error of errors) console.error(error.stack || error.message);
  process.exit(1);
}
console.log('App definition is valid against the Zapier schema.');
