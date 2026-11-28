(function (global) {
  const api = typeof global.browser !== "undefined" ? global.browser : global.chrome;
  global.extApi = api;
})(typeof globalThis !== "undefined" ? globalThis : window);
