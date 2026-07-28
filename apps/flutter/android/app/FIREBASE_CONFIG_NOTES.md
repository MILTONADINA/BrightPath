# Why google-services.json is COMMITTED here

Root `.gitignore:103` carries a blanket `**/google-services.json`. That rule is
the usual advice, and here it was actively harmful: the Google Services Gradle
plugin fails the RELEASE build outright without this file
(`:app:processReleaseGoogleServices — File google-services.json is missing`), so
a clean clone could not build a release Android artifact at all, and before the
plugin was wired it built fine while push notifications silently never worked.

`app/.gitignore` therefore negates it with `!google-services.json`. Do not remove
that negation.

## It is safe to commit

The file holds public client identifiers — project id, app id, and the Android
API key — that ship inside every APK and are extractable from any installed
build. They are not secrets. What protects the project is Firebase Security
Rules and the API key's package-name + SHA-1 restrictions, not the key's
secrecy. Server-side credentials (service-account JSON, FCM server keys) are a
different class and must NEVER be committed.

## A caution learned the hard way, 2026-07-28

An audit flagged this file as "fabricated credentials" because its values
appeared nowhere in the repo, git history, or docs — and it was deleted. That
inference was wrong: the file is gitignored at root, so absence from git is
exactly what you should expect, and the values matched the genuine Firebase
download byte for byte.

Absence from version control is not evidence of forgery for a gitignored file.
To check whether a config is real, compare it against the source of truth
(the Firebase console, or a fresh download) — not against the repo.

## iOS still needs its counterpart

`ios/Runner/GoogleService-Info.plist` is still absent. Download it from the same
project (**brghtpath-e1f46**) and add it through **Xcode**, so it joins the
Runner target's Resources build phase — copying the file into the folder is not
enough; it must appear in `project.pbxproj` or iOS Firebase init fails and no
APNs token is ever registered.
