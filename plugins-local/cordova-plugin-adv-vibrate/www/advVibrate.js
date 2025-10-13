var exec = require('cordova/exec');

exports.pattern = function (durations) {
  durations = Array.isArray(durations) ? durations : [200];
  exec(null, null, 'AdvancedVibrate', 'pattern', [durations]);
};

module.exports = exports;
