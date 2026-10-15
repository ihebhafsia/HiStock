import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../data/auth_api.dart';
import '../data/auth_models.dart';
import '../data/auth_providers.dart';
import '../data/auth_repository.dart';
import '../data/auth_token_coordinator.dart';
import '../data/authenticated_api.dart';
import 'auth_state.dart';

final authControllerProvider = AsyncNotifierProvider<AuthController, AuthState>(
  AuthController.new,
);

class AuthController extends AsyncNotifier<AuthState> {
  late AuthRepository _repository;
  late AuthenticatedApi _authenticatedApi;
  late AuthTokenCoordinator _coordinator;

  @override
  Future<AuthState> build() async {
    _repository = ref.read(authRepositoryProvider);
    _authenticatedApi = ref.read(authenticatedApiProvider);
    _coordinator = ref.read(authTokenCoordinatorProvider);
    _coordinator.onRefreshing = () {
      final current = state.asData?.value;
      if (current?.user case final user?) {
        state = AsyncData(AuthState(status: AuthStatus.refreshing, user: user));
      }
    };
    _coordinator.onRefreshed = (tokens) {
      state = AsyncData(
        AuthState(status: AuthStatus.authenticated, user: tokens.user),
      );
    };
    _coordinator.onSessionInvalidated = () {
      state = const AsyncData(AuthState(status: AuthStatus.unauthenticated));
    };

    try {
      final tokens = await _repository.restoreSession();
      if (tokens == null) {
        return const AuthState(status: AuthStatus.unauthenticated);
      }
      return AuthState(status: AuthStatus.authenticated, user: tokens.user);
    } catch (error) {
      return AuthState(
        status: AuthStatus.error,
        message: error is AuthApiException
            ? error.message
            : 'Secure session restoration is unavailable.',
      );
    }
  }

  Future<void> login({required String email, required String password}) async {
    state = const AsyncData(AuthState(status: AuthStatus.authenticating));
    try {
      final result = await _repository.login(email: email, password: password);
      switch (result) {
        case AuthLoginSuccess(:final tokens):
          state = AsyncData(
            AuthState(status: AuthStatus.authenticated, user: tokens.user),
          );
        case AuthVerificationRequired(:final user):
          state = AsyncData(
            AuthState(
              status: AuthStatus.verificationRequired,
              email: user.email,
              user: user,
            ),
          );
      }
    } catch (error) {
      state = AsyncData(_errorState(error));
    }
  }

  Future<void> register({
    required String fullName,
    required String email,
    required String password,
  }) async {
    state = const AsyncData(AuthState(status: AuthStatus.authenticating));
    try {
      await _repository.register(
        fullName: fullName,
        email: email,
        password: password,
      );
      state = AsyncData(
        AuthState(
          status: AuthStatus.verificationRequired,
          email: email.trim().toLowerCase(),
          message: 'If an eligible account exists, instructions will be sent.',
        ),
      );
    } catch (error) {
      state = AsyncData(_errorState(error));
    }
  }

  Future<void> verifyEmail(String token) async {
    state = const AsyncData(AuthState(status: AuthStatus.authenticating));
    try {
      await _repository.verifyEmail(token);
      state = const AsyncData(AuthState(status: AuthStatus.unauthenticated));
    } catch (error) {
      state = AsyncData(_errorState(error));
    }
  }

  Future<void> resendVerification(String email) async {
    state = const AsyncData(AuthState(status: AuthStatus.authenticating));
    try {
      await _repository.resendVerification(email);
      state = AsyncData(
        AuthState(
          status: AuthStatus.verificationRequired,
          email: email,
          message: 'If an eligible account exists, instructions will be sent.',
        ),
      );
    } catch (error) {
      state = AsyncData(_errorState(error));
    }
  }

  Future<void> forgotPassword(String email) async {
    state = const AsyncData(AuthState(status: AuthStatus.authenticating));
    try {
      await _repository.forgotPassword(email);
      state = const AsyncData(AuthState(status: AuthStatus.unauthenticated));
    } catch (error) {
      state = AsyncData(_errorState(error));
    }
  }

  Future<void> resetPassword({
    required String token,
    required String password,
  }) async {
    state = const AsyncData(AuthState(status: AuthStatus.authenticating));
    try {
      await _repository.resetPassword(token: token, password: password);
      state = const AsyncData(AuthState(status: AuthStatus.unauthenticated));
    } catch (error) {
      state = AsyncData(_errorState(error));
    }
  }

  Future<AuthUser?> updateProfile(String fullName) async {
    try {
      final user = await _authenticatedApi.updateProfile(fullName.trim());
      state = AsyncData(
        AuthState(status: AuthStatus.authenticated, user: user),
      );
      return user;
    } catch (error) {
      return null;
    }
  }

  Future<AuthUser> loadProfile() => _authenticatedApi.me();

  Future<void> logout() async {
    try {
      await _repository.logout();
    } catch (_) {
      // Local credentials are cleared even when the server cannot be reached.
    } finally {
      state = const AsyncData(AuthState(status: AuthStatus.unauthenticated));
    }
  }

  Future<void> logoutAll() async {
    final accessToken = _coordinator.accessToken;
    try {
      if (accessToken != null) await _repository.logoutAll(accessToken);
    } catch (_) {
      // Local credentials are cleared even when the server cannot be reached.
    } finally {
      state = const AsyncData(AuthState(status: AuthStatus.unauthenticated));
    }
  }

  Future<List<AuthSessionInfo>> loadSessions() => _authenticatedApi.sessions();

  Future<void> revokeSession(String id) async {
    await _authenticatedApi.revokeSession(id);
  }

  AuthState _errorState(Object error) => AuthState(
    status: AuthStatus.error,
    errorCode: error is AuthApiException ? error.code : null,
    message: error is AuthApiException
        ? error.message
        : 'We could not complete that request. Please try again.',
  );
}
