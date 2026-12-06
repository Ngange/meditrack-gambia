# Building and publishing the Android app

Do the one-time setup (1 to 3) once. After that, a new version is steps 4 to 6.

## 1. Make your signing key (once)

Android only lets a new APK replace an installed one if both were signed with the same key. This key is that identity. Use the JDK 17 you already have. In Git Bash or Command Prompt:

    keytool -genkeypair -v -storetype PKCS12 -keystore C:\Users\YOURNAME\meditrack-release.jks -alias meditrack -keyalg RSA -keysize 2048 -validity 10000

It asks for a password (use the same one if it asks twice) and some details (name, organisation; any sensible answers). Keep the file OUTSIDE your project folder.

## 2. Back it up (this matters)

If you lose this file or its password, nobody can update the app. They would have to uninstall it and lose the data stored on their phone. So:

- Copy `meditrack-release.jks` to a second place now: a USB stick, and a private cloud folder you control.
- Save the password and the alias (`meditrack`) in your password manager, next to the file's location.
- Never put the file or the password in Git. (Check that `*.jks` is in your `.gitignore`.)

## 3. Tell Gradle where it is (once)

Create or edit `C:\Users\YOURNAME\.gradle\gradle.properties` (outside the project, so it survives rebuilds) and add, using forward slashes in the path:

    MEDITRACK_KEYSTORE_FILE=C:/Users/YOURNAME/meditrack-release.jks
    MEDITRACK_KEYSTORE_PASSWORD=your-password
    MEDITRACK_KEY_ALIAS=meditrack
    MEDITRACK_KEY_PASSWORD=your-password

If these are missing, the build stops with a message saying so (it never falls back to the shared debug key).

## 4. Build

In `C:\mt\mobile`, with `.env` containing `EXPO_PUBLIC_API_URL=https://meditrack-gambia.onrender.com`:

    npx expo prebuild --platform android --clean
    npx expo run:android --variant release

The file is `android\app\build\outputs\apk\release\app-release.apk`. The first time, uninstall the old app called "mobile" from your phone: this build has a new id (`gm.meditrack.app`) and installs next to it otherwise.

Before each new version, raise `android.versionCode` in `app.json` by one (1, 2, 3...). Android refuses an update whose number is not higher.

## 5. Check the signature

    keytool -printcert -jarfile app-release.apk

Note the SHA-256 line. Every future build must show the same one.

## 6. Publish on GitHub

1. Rename the file to exactly `meditrack-gambia.apk`.
2. On GitHub: your repository, **Releases**, **Draft a new release**. Tag `v1.0.0`, attach the file, **Publish release**.
3. The website's **Download the app** button points to `https://github.com/Ngange/meditrack-gambia/releases/latest/download/meditrack-gambia.apk`, so it always serves the newest release.

Important: if the repository is private, other people cannot download from its releases. Either make the repository public, or create a separate PUBLIC repository just for releases (for example `meditrack-gambia-app`), publish the APK there, and in Vercel set `VITE_APK_URL` to its link `https://github.com/YOURNAME/meditrack-gambia-app/releases/latest/download/meditrack-gambia.apk`, then redeploy.
