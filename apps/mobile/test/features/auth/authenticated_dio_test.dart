import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:histock_mobile/src/core/config/app_environment.dart';
import 'package:histock_mobile/src/features/auth/application/auth_controller.dart';
import 'package:histock_mobile/src/features/auth/application/auth_state.dart';
import 'package:histock_mobile/src/features/auth/data/auth_providers.dart';
import 'package:histock_mobile/src/features/auth/data/auth_token_coordinator.dart';
import 'package:histock_mobile/src/features/auth/data/secure_token_store.dart';

class MemoryTokenStore implements AuthTokenStore {
  MemoryTokenStore(this.refreshToken);
  String? refreshToken;

  @override
  Future<String?> readRefreshToken() async => refreshToken;

  @override
  Future<void> writeRefreshToken(String token) async => refreshToken = token;

  @override
  Future<void> clear() async => refreshToken = null;
}

class AuthTestAdapter implements HttpClientAdapter {
  int refreshRequests = 0;
  int meRequests = 0;
  int logoutRequests = 0;

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    if (options.uri.path.endsWith('/auth/refresh')) {
      refreshRequests += 1;
      await Future<void>.delayed(const Duration(milliseconds: 20));
      return _json({
        'accessToken': 'fresh-access',
        'refreshToken': 'rotated-refresh',
        'tokenType': 'Bearer',
        'expiresIn': 600,
        'user': {
          'id': 'user-id',
          'email': 'owner@example.test',
          'fullName': 'Owner',
          'emailVerified': true,
          'status': 'ACTIVE',
        },
      });
    }
    if (options.uri.path.endsWith('/auth/me')) {
      meRequests += 1;
      if (options.headers['Authorization'] != 'Bearer fresh-access') {
        return _json({
          'error': {'code': 'UNAUTHORIZED', 'message': 'Unauthorized'},
        }, 401);
      }
      return _json({
        'id': 'user-id',
        'email': 'owner@example.test',
        'fullName': 'Owner',
        'emailVerified': true,
        'status': 'ACTIVE',
      });
    }
    if (options.uri.path.endsWith('/auth/logout')) {
      logoutRequests += 1;
      return _json({'success': true});
    }
    return _json({
      'error': {'code': 'NOT_FOUND', 'message': 'Not found'},
    }, 404);
  }

  ResponseBody _json(Object value, [int status = 200]) =>
      ResponseBody.fromString(
        jsonEncode(value),
        status,
        headers: {
          Headers.contentTypeHeader: [Headers.jsonContentType],
        },
      );

  @override
  void close({bool force = false}) {}
}

class FailingTokenStore implements AuthTokenStore {
  @override
  Future<String?> readRefreshToken() async =>
      throw StateError('secure storage unavailable');

  @override
  Future<void> writeRefreshToken(String token) async =>
      throw StateError('secure storage unavailable');

  @override
  Future<void> clear() async => throw StateError('secure storage unavailable');
}

class WriteFailingTokenStore implements AuthTokenStore {
  @override
  Future<String?> readRefreshToken() async => 'initial-refresh';

  @override
  Future<void> writeRefreshToken(String token) async =>
      throw StateError('secure storage write failed');

  @override
  Future<void> clear() async => throw StateError('secure storage clear failed');
}

void main() {
  test('concurrent 401 responses share one refresh and retry once', () async {
    final adapter = AuthTestAdapter();
    final tokenStore = MemoryTokenStore('initial-refresh');
    final container = ProviderContainer(
      overrides: [
        appEnvironmentProvider.overrideWithValue(
          AppEnvironment.fromValues(flavorName: 'development'),
        ),
        authTokenStoreProvider.overrideWithValue(tokenStore),
        authHttpAdapterFactoryProvider.overrideWithValue(() => adapter),
      ],
    );
    addTearDown(container.dispose);

    final api = container.read(authenticatedApiProvider);
    final profiles = await Future.wait([api.me(), api.me()]);

    expect(profiles, hasLength(2));
    expect(adapter.refreshRequests, 1);
    expect(adapter.meRequests, 4);
    expect(tokenStore.refreshToken, 'rotated-refresh');
    expect(
      container.read(authTokenCoordinatorProvider).accessToken,
      'fresh-access',
    );
  });

  test(
    'startup restores a session by rotating the stored refresh token',
    () async {
      final adapter = AuthTestAdapter();
      final tokenStore = MemoryTokenStore('initial-refresh');
      final container = ProviderContainer(
        overrides: [
          appEnvironmentProvider.overrideWithValue(
            AppEnvironment.fromValues(flavorName: 'development'),
          ),
          authTokenStoreProvider.overrideWithValue(tokenStore),
          authHttpAdapterFactoryProvider.overrideWithValue(() => adapter),
        ],
      );
      addTearDown(container.dispose);

      final state = await container.read(authControllerProvider.future);

      expect(state.status, AuthStatus.authenticated);
      expect(state.user?.email, 'owner@example.test');
      expect(tokenStore.refreshToken, 'rotated-refresh');
      expect(adapter.refreshRequests, 1);
    },
  );

  test('secure-storage errors surface during startup restoration', () async {
    final container = ProviderContainer(
      overrides: [
        appEnvironmentProvider.overrideWithValue(
          AppEnvironment.fromValues(flavorName: 'development'),
        ),
        authTokenStoreProvider.overrideWithValue(FailingTokenStore()),
      ],
    );
    addTearDown(container.dispose);

    await expectLater(
      container.read(authRepositoryProvider).restoreSession(),
      throwsA(isA<StateError>()),
    );
  });

  test(
    'revokes a fresh session if rotated credentials cannot be stored',
    () async {
      final adapter = AuthTestAdapter();
      final container = ProviderContainer(
        overrides: [
          appEnvironmentProvider.overrideWithValue(
            AppEnvironment.fromValues(flavorName: 'development'),
          ),
          authTokenStoreProvider.overrideWithValue(WriteFailingTokenStore()),
          authHttpAdapterFactoryProvider.overrideWithValue(() => adapter),
        ],
      );
      addTearDown(container.dispose);

      await expectLater(
        container.read(authRepositoryProvider).restoreSession(),
        throwsA(isA<StateError>()),
      );
      expect(adapter.logoutRequests, 1);
      expect(container.read(authTokenCoordinatorProvider).accessToken, isNull);
    },
  );

  test(
    'interceptor rejects after storage failure and revokes the fresh session',
    () async {
      final adapter = AuthTestAdapter();
      final container = ProviderContainer(
        overrides: [
          appEnvironmentProvider.overrideWithValue(
            AppEnvironment.fromValues(flavorName: 'development'),
          ),
          authTokenStoreProvider.overrideWithValue(WriteFailingTokenStore()),
          authHttpAdapterFactoryProvider.overrideWithValue(() => adapter),
        ],
      );
      addTearDown(container.dispose);

      await expectLater(
        container.read(authenticatedApiProvider).me(),
        throwsA(isA<DioException>()),
      );
      expect(adapter.refreshRequests, 1);
      expect(adapter.logoutRequests, 1);
      expect(container.read(authTokenCoordinatorProvider).accessToken, isNull);
    },
  );
}
