import 'package:flutter_riverpod/flutter_riverpod.dart';

enum AppFlavor { development, staging, production }

class AppEnvironment {
  const AppEnvironment({required this.flavor, required this.apiBaseUrl});

  static const _developmentApiUrl = 'http://10.0.2.2:3001/api/v1';

  final AppFlavor flavor;
  final Uri apiBaseUrl;

  String get dioBaseUrl {
    final rawUrl = apiBaseUrl.toString();
    return rawUrl.endsWith('/') ? rawUrl : '$rawUrl/';
  }

  bool get isDevelopment => flavor == AppFlavor.development;

  factory AppEnvironment.fromDefines() {
    const configuredFlavor = String.fromEnvironment('HISTOCK_FLAVOR');
    const configuredApiUrl = String.fromEnvironment('HISTOCK_API_BASE_URL');
    const isReleaseBuild = bool.fromEnvironment('dart.vm.product');

    return AppEnvironment.fromValues(
      flavorName: configuredFlavor.isEmpty
          ? (isReleaseBuild ? 'production' : 'development')
          : configuredFlavor,
      apiBaseUrl: configuredApiUrl,
    );
  }

  factory AppEnvironment.fromValues({
    required String flavorName,
    String apiBaseUrl = '',
  }) {
    final flavor = switch (flavorName.trim().toLowerCase()) {
      'development' || 'dev' => AppFlavor.development,
      'staging' => AppFlavor.staging,
      'production' || 'prod' => AppFlavor.production,
      _ => throw ArgumentError.value(
        flavorName,
        'flavorName',
        'Expected development, staging, or production.',
      ),
    };
    final resolvedApiUrl = apiBaseUrl.trim().isEmpty
        ? (flavor == AppFlavor.development ? _developmentApiUrl : null)
        : apiBaseUrl.trim();

    if (resolvedApiUrl == null) {
      throw StateError(
        'HISTOCK_API_BASE_URL is required outside development builds.',
      );
    }

    final uri = Uri.tryParse(resolvedApiUrl);
    if (uri == null || !uri.hasScheme || uri.host.isEmpty) {
      throw ArgumentError.value(
        resolvedApiUrl,
        'apiBaseUrl',
        'Expected an absolute HTTP(S) URL.',
      );
    }
    if (uri.hasQuery || uri.hasFragment) {
      throw ArgumentError.value(
        resolvedApiUrl,
        'apiBaseUrl',
        'Query parameters and fragments are not allowed.',
      );
    }
    if (flavor != AppFlavor.development && uri.scheme != 'https') {
      throw ArgumentError.value(
        resolvedApiUrl,
        'apiBaseUrl',
        'Staging and production API URLs must use HTTPS.',
      );
    }
    if (uri.scheme != 'http' && uri.scheme != 'https') {
      throw ArgumentError.value(
        resolvedApiUrl,
        'apiBaseUrl',
        'Only HTTP and HTTPS are supported.',
      );
    }

    return AppEnvironment(flavor: flavor, apiBaseUrl: uri);
  }
}

final appEnvironmentProvider = Provider<AppEnvironment>(
  (ref) => AppEnvironment.fromDefines(),
);
