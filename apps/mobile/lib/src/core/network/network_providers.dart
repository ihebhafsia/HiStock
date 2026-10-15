import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../config/app_environment.dart';
import 'api_health.dart';
import 'api_health_client.dart';

final dioProvider = Provider<Dio>((ref) {
  final environment = ref.watch(appEnvironmentProvider);
  final dio = Dio(
    BaseOptions(
      baseUrl: environment.dioBaseUrl,
      connectTimeout: const Duration(seconds: 5),
      receiveTimeout: const Duration(seconds: 8),
      sendTimeout: const Duration(seconds: 8),
      headers: const <String, String>{'Accept': 'application/json'},
    ),
  );
  ref.onDispose(() => dio.close(force: true));
  return dio;
});

final apiHealthClientProvider = Provider<ApiHealthClient>(
  (ref) => ApiHealthClient(ref.watch(dioProvider)),
);

final apiHealthProvider = FutureProvider<ApiHealth>(
  (ref) => ref.watch(apiHealthClientProvider).fetch(),
);
