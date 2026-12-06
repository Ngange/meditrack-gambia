// Where the Android app file lives. The default is the newest GitHub release of this project, uploaded under the
// fixed name meditrack-gambia.apk, so the link never changes when a new version is published.
// To point somewhere else, set VITE_APK_URL in Vercel (Settings, Environment Variables) and redeploy.
export const APK_URL: string =
  import.meta.env.VITE_APK_URL || 'https://github.com/Ngange/meditrack-gambia/releases/latest/download/meditrack-gambia.apk';
