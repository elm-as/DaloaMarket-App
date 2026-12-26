// babel-preset-expo est fourni par expo, pas installé directement par l'app : on le cherche
// depuis expo. Sinon la fabrication iPhone ne le trouve pas, car Xcode lance Node sans pnpm.
const presetExpo = require.resolve('babel-preset-expo', {
  paths: [require.resolve('expo/package.json')],
});

module.exports = function (api) {
  api.cache(true);
  return {
    presets: [presetExpo],
    plugins: ['react-native-reanimated/plugin'],
  };
};
