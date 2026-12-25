# Recall · Shared photo albums for events

After a football match or a birthday, the photos usually end up scattered across different phones. I built **Recall** to give everyone at the event one album they can contribute to from the camera.

I built the mobile app and the [Spring Boot API](https://github.com/Austyne/events-photo-mobileapp-backend) as a solo project. This repository contains the **React Native, Expo and TypeScript** client.

## From the camera to the album

1. **Create or join an event.** The [event form](components/create-event-form.tsx) collects its name, location and schedule. The [event service](service/eventService.ts) handles creation and membership requests.
2. **Take a photo.** The [camera screen](app/camera-test.tsx) checks camera permissions, lets the guest switch cameras and captures an image with Expo Camera.
3. **Upload the image.** The [storage service](service/supabaseService.ts) converts the local file to a blob and sends it to Supabase Storage under an event-specific path. It then posts the image URL to the API.
4. **Open the album.** The [event details screen](app/event-details.tsx) refreshes when it regains focus and displays the gallery. Tap a thumbnail to open the full-size image.

The backend stores the event, uploader and image URL in a relational database. Images go directly to storage, so the API only handles metadata. See the [API walkthrough](https://github.com/Austyne/events-photo-mobileapp-backend#try-the-api) to try that part independently.

## Run the client

Use Node.js with npm, an Expo-compatible development environment and a device with a camera. The project uses Expo SDK 54. Start the [backend with the local profile](https://github.com/Austyne/events-photo-mobileapp-backend#local-development) before testing API requests.

1. Install the dependencies from the repository root.

   ```bash
   npm ci
   ```

2. Create a local `.env.local` file with the API base URL. For a simulator that can reach the API on the same host, use the following value.

   ```dotenv
   EXPO_PUBLIC_API_URL=http://localhost:8080
   ```

   On a physical phone, replace `localhost` with the development machine’s reachable LAN address. Keep the port and omit the trailing slash.

3. For camera uploads, use a Supabase project and test bucket you control. The storage URL, client key and bucket name are currently constants in [supabaseService.ts](service/supabaseService.ts). The client builds public image URLs, so use non-sensitive sample photos and a client-safe key.

4. Start Expo and open the project on your device.

   ```bash
   npx expo start
   ```

## Integration status

The login screen stores the API token with the signed-in user. The event and photo metadata requests still need to forward that token as a bearer token. With the authenticated Spring Boot API, those calls can return `401` after a successful login. Supabase authorisation is separate from the API login.

## Checks

Run the linter and TypeScript checks from the project root.

```bash
npm run lint
npx tsc --noEmit
```

For a manual camera check, test permission denial, switching cameras and returning to the album. When testing the complete upload flow, check both the storage object and the event record. A successful upload alone does not confirm that the API saved the URL.

## Expo resources

This app started with [Expo](https://expo.dev) and `create-expo-app`. It uses [file-based routing](https://docs.expo.dev/router/introduction/).

- [Development builds](https://docs.expo.dev/develop/development-builds/introduction/) · [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/) · [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/) · [Expo Go](https://expo.dev/go)
- [Expo documentation](https://docs.expo.dev/) · [Guides](https://docs.expo.dev/guides/) · [Tutorial](https://docs.expo.dev/tutorial/introduction/)
- [Expo on GitHub](https://github.com/expo/expo) · [Expo community](https://chat.expo.dev)
