// Signs the release APK with your own keystore instead of the shared debug key.
// The keystore details are read from android/gradle.properties (or ~/.gradle/gradle.properties):
//   MEDITRACK_KEYSTORE_FILE, MEDITRACK_KEYSTORE_PASSWORD, MEDITRACK_KEY_ALIAS, MEDITRACK_KEY_PASSWORD
// If they are missing, the build stops with a clear message instead of silently using the debug key.
const { withAppBuildGradle } = require('expo/config-plugins');

const SIGNING = `
    signingConfigs {
        meditrackRelease {
            if (!project.hasProperty('MEDITRACK_KEYSTORE_FILE')) {
                throw new GradleException('MEDITRACK_KEYSTORE_FILE is not set. See the keystore steps in docs/hosting/MOBILE_RELEASE.md.')
            }
            storeFile file(MEDITRACK_KEYSTORE_FILE)
            storePassword MEDITRACK_KEYSTORE_PASSWORD
            keyAlias MEDITRACK_KEY_ALIAS
            keyPassword MEDITRACK_KEY_PASSWORD
        }
    }
`;

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let g = cfg.modResults.contents;
    if (g.includes('meditrackRelease')) return cfg;

    // Add our signing config right before the buildTypes block.
    const bt = g.search(/^\s*buildTypes\s*\{/m);
    if (bt === -1) throw new Error('withReleaseSigning: could not find buildTypes in android/app/build.gradle');
    g = g.slice(0, bt) + SIGNING + g.slice(bt);

    // Inside buildTypes { ... release { ... } }, use our config.
    const releaseAt = g.search(/buildTypes\s*\{[\s\S]*?\brelease\s*\{/);
    if (releaseAt === -1) throw new Error('withReleaseSigning: could not find the release build type');
    const head = g.slice(0, releaseAt);
    const tail = g.slice(releaseAt).replace(/(\brelease\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/, '$1signingConfig signingConfigs.meditrackRelease');
    if (tail === g.slice(releaseAt)) throw new Error('withReleaseSigning: release build type does not use signingConfigs.debug as expected');
    cfg.modResults.contents = head + tail;
    return cfg;
  });
};
