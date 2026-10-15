import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/config/app_environment.dart';
import 'auth_api.dart';
import 'auth_repository.dart';
import 'auth_token_coordinator.dart';
import 'authenticated_api.dart';
import 'secure_token_store.dart';

final authHttpAdapterFactoryProvider = Provider<HttpClientAdapter Function()>(
  (ref) => () => Dio().httpClientAdapter,
);

final authPublicDioProvider = Provider<Dio>((ref) {
  final environment = ref.watch(appEnvironmentProvider);
  final dio = Dio(_baseOptions(environment.dioBaseUrl));
  dio.httpClientAdapter = ref.watch(authHttpAdapterFactoryProvider)();
  ref.onDispose(() => dio.close(force: true));
  return dio;
});

final authApiProvider = Provider<AuthApi>(
  (ref) => AuthApi(ref.watch(authPublicDioProvider)),
);

final authRepositoryProvider = Provider<AuthRepository>(
  (ref) => AuthRepository(
    api: ref.watch(authApiProvider),
    tokenStore: ref.watch(authTokenStoreProvider),
    tokenCoordinator: ref.watch(authTokenCoordinatorProvider),
  ),
);

final authenticatedDioProvider = Provider<Dio>((ref) {
  final environment = ref.watch(appEnvironmentProvider);
  final repository = ref.watch(authRepositoryProvider);
  final coordinator = ref.watch(authTokenCoordinatorProvider);
  final dio = Dio(_baseOptions(environment.dioBaseUrl));
  dio.httpClientAdapter = ref.watch(authHttpAdapterFactoryProvider)();

  dio.interceptors.add(
    InterceptorsWrapper(
      onRequest: (options, handler) {
        final accessToken = coordinator.accessToken;
        if (accessToken != null) {
          options.headers['Authorization'] = 'Bearer $accessToken';
        }
        handler.next(options);
      },
      onError: (error, handler) async {
        final options = error.requestOptions;
        if (error.response?.statusCode != 401 ||
            options.extra['authRetry'] == true ||
            !_canRetryAfterAuthentication(options)) {
          handler.next(error);
          return;
        }

        String? accessToken;
        try {
          accessToken = await repository.refreshAccessToken();
        } catch (refreshError) {
          handler.next(
            DioException(
              requestOptions: options,
              error: refreshError,
              type: DioExceptionType.unknown,
            ),
          );
          return;
        }
        if (accessToken == null) {
          handler.next(error);
          return;
        }

        options.extra['authRetry'] = true;
        options.headers['Authorization'] = 'Bearer $accessToken';
        try {
          final response = await dio.fetch<dynamic>(options);
          handler.resolve(response);
        } on DioException catch (retryError) {
          handler.next(retryError);
        }
      },
    ),
  );

  ref.onDispose(() => dio.close(force: true));
  return dio;
});

final authenticatedApiProvider = Provider<AuthenticatedApi>(
  (ref) => AuthenticatedApi(ref.watch(authenticatedDioProvider)),
);

bool _canRetryAfterAuthentication(RequestOptions options) {
  final method = options.method.toUpperCase();
  if (const {'GET', 'HEAD', 'OPTIONS'}.contains(method)) return true;
  return options.headers.keys.any(
    (key) => key.toLowerCase() == 'idempotency-key',
  );
}

BaseOptions _baseOptions(String baseUrl) => BaseOptions(
  baseUrl: baseUrl,
  connectTimeout: const Duration(seconds: 5),
  receiveTimeout: const Duration(seconds: 8),
  sendTimeout: const Duration(seconds: 8),
  headers: const {'Accept': 'application/json'},
);
