# Recall · Shared photo albums for events

After a football match or a birthday, the photos usually end up scattered across different phones. I built **Recall** to give everyone at the event one album they can contribute to from the camera.

I built the mobile app and the [Spring Boot API](https://github.com/Austyne/events-photo-mobileapp-backend) as a solo project. This repository contains the **React Native, Expo and TypeScript** client.

## From the camera to the album

1. **Create or join an event.** The [event form](components/create-event-form.tsx) collects its name, location and schedule. The [event service](service/eventService.ts) handles creation and membership requests.
2. **Take a photo.** The [camera screen](app/camera-test.tsx) checks camera permissions, lets the guest switch cameras and captures an image with Expo Camera.
3. **Upload the image.** The [storage service](service/supabaseService.ts) converts the local file to a blob and sends it to Supabase Storage under an event-specific path. The event service then sends the image URL to the Recall API under the signed-in account.
4. **Open the album.** The [event details screen](app/event-details.tsx) refreshes when it regains focus and displays the gallery. Tap a thumbnail to open the full-size image.

The backend stores the event, uploader and image URL in a relational database. Images go directly to storage, so the API only handles metadata. See the [API walkthrough](https://github.com/Austyne/events-photo-mobileapp-backend#try-the-api) to try that part independently.

## Run the client

Use Node.js 22.18+ with npm, an Expo-compatible development environment and a device with a camera. The project uses Expo SDK 54. Start the [backend with the local profile](https://github.com/Austyne/events-photo-mobileapp-backend#local-development) before testing API requests.

1. Install the dependencies from the repository root.

   ```bash
   npm ci
   ```

2. Copy [.env.example](.env.example) to `.env.local` and set the API base URL. For a simulator that can reach the API on the same host, use the following value.

   ```dotenv
   EXPO_PUBLIC_API_URL=http://localhost:8080
   ```

   On a physical phone, replace `localhost` with the development machine’s reachable LAN address. Keep the port and omit the trailing slash. Use HTTPS for a deployed API.

3. For photo uploads, set `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` and `EXPO_PUBLIC_SUPABASE_BUCKET` in the same file. Use a test project with a public bucket and an upload policy for the client. Expo bundles these values into the app. Use only a public anon key and keep service-role credentials on the server. Photos use public URLs, so use non-sensitive samples.

4. Start Expo and open the project on your device.

   ```bash
   npx expo start
   ```

## Authentication

The [login service](service/userService.ts) reads the username and token returned by Spring Boot. The [event service](service/eventService.ts) adds the bearer token to each Recall event request, including photo metadata. Supabase receives its own storage credentials. A `401` ends the current session and prompts you to sign in again.

On Android and iOS, [AuthProvider](context/AuthContext.tsx) stores the session in Expo SecureStore. Rebuild custom development clients after adding this native module. Older builds kept sessions in AsyncStorage, so the first launch after upgrading clears the old session and requires a fresh login. Web sessions last until the page reloads.

## Checks

Run the request tests, linter and TypeScript checks from the project root.

```bash
npm test
npm run lint
npx tsc --noEmit
```

Sign in, create an event and open it. Join the event from a second account, upload a test photo, then reopen the album and confirm the API recorded the correct uploader. After signing out, check that the camera and album are no longer accessible.

For a manual camera check, test permission denial, switching cameras and returning to the album. When testing the complete upload flow, check both the storage object and the event record. A successful upload alone does not confirm that the API saved the URL.

## Expo resources

This app started with [Expo](https://expo.dev) and `create-expo-app`. It uses [file-based routing](https://docs.expo.dev/router/introduction/).

- [Development builds](https://docs.expo.dev/develop/development-builds/introduction/) · [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/) · [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/) · [Expo Go](https://expo.dev/go)
- [Expo documentation](https://docs.expo.dev/) · [Guides](https://docs.expo.dev/guides/) · [Tutorial](https://docs.expo.dev/tutorial/introduction/)
- [Expo on GitHub](https://github.com/expo/expo) · [Expo community](https://chat.expo.dev)
