# HiStock Mobile

The Flutter client shell supports Android and iOS, Material 3 light/dark themes, English/French/Arabic localization, adaptive navigation, Riverpod dependency injection, Dio API connectivity, and a Drift local-settings database.

From the repository root, install dependencies and start the API and local services as described in [the development guide](../../docs/development.md). Then run the Android app from this directory:

```sh
flutter pub get
flutter run --dart-define=HISTOCK_API_BASE_URL=http://10.0.2.2:3001/api/v1
```

Use `http://localhost:3001/api/v1` for an iOS simulator. Run checks with `dart format --output=none --set-exit-if-changed lib test integration_test`, `flutter analyze`, and `flutter test`.

Business screens are Phase 1 placeholders. The local database contains preferences only; business caching and offline synchronization are not implemented.
