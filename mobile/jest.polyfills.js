// Before jest-expo / RN preset (shloka_sadhana pattern): satisfies Expo SDK 54 winter globals in Jest.
if (!global.import) {
  global.import = {
    meta: {
      url: '',
      resolve: (specifier) => specifier,
    },
  };
}

global.__ExpoImportMetaRegistry = {
  register: () => {},
  resolve: () => undefined,
};

if (!global.structuredClone) {
  global.structuredClone = (obj) => JSON.parse(JSON.stringify(obj));
}

global.__reanimatedWorkletInit = () => {};
