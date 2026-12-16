'use strict';

const addApiKey = (request, z, bundle) => {
  request.headers = request.headers || {};
  if (bundle.authData && bundle.authData.apiKey) {
    request.headers.Authorization = `Bearer ${bundle.authData.apiKey}`;
  }
  request.headers.Accept = 'application/json';
  return request;
};

// Every error of the API has the form {"error":{"code","message","request_id"}}.
const raiseForApiError = (response, z) => {
  if (response.status < 400) return response;
  let code = 'http_' + response.status;
  let message = `The API answered ${response.status}.`;
  let requestId;
  try {
    const body = response.data !== undefined ? response.data : JSON.parse(response.content);
    if (body && body.error) {
      code = body.error.code || code;
      message = body.error.message || message;
      requestId = body.error.request_id;
    }
  } catch (e) {
    // A 502 or 504 from the load balancer may not be JSON.
  }
  const text = requestId ? `${message} (request ${requestId})` : message;
  if (response.status === 401 || response.status === 403) {
    throw new z.errors.ExpiredAuthError(text);
  }
  if (response.status === 429) {
    const retryAfter = parseInt(response.headers.get('retry-after'), 10);
    throw new z.errors.ThrottledError(text, Number.isFinite(retryAfter) ? retryAfter : 60);
  }
  throw new z.errors.Error(text, code, response.status);
};

// A request made with skipThrowForStatus handles its own statuses.
const handleErrors = (response, z) => {
  const skip = response.skipThrowForStatus || (response.request && response.request.skipThrowForStatus);
  return skip ? response : raiseForApiError(response, z);
};

module.exports = { befores: [addApiKey], afters: [handleErrors], raiseForApiError };
