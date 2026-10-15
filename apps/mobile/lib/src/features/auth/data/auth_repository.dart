import 'auth_api.dart';
import 'auth_models.dart';
import 'auth_token_coordinator.dart';
import 'secure_token_store.dart';

class AuthRepository {
  const AuthRepository({
    required AuthApi api,
    required AuthTokenStore tokenStore,
    required AuthTokenCoordinator tokenCoordinator,
  }) : _api = api,
       _tokenStore = tokenStore,
       _tokenCoordinator = tokenCoordinator;

  final AuthApi _api;
  final AuthTokenStore _tokenStore;
  final AuthTokenCoordinator _tokenCoordinator;

  Future<AuthLoginResult> login({
    required String email,
    required String password,
  }) async {
    final result = await _api.login(email: email, password: password);
    if (result case AuthLoginSuccess(:final tokens)) {
      await _saveOrRevoke(tokens);
    }
    return result;
  }

  Future<AuthTokens?> restoreSession() async {
    final refreshToken = await _tokenStore.readRefreshToken();
    if (refreshToken == null || refreshToken.isEmpty) return null;
    try {
      return await _tokenCoordinator.refreshOnce(() => _rotate(refreshToken));
    } on AuthApiException catch (error) {
      if (error.statusCode == 400 || error.statusCode == 401) {
        await _invalidate();
        return null;
      }
      rethrow;
    }
  }

  Future<String?> refreshAccessToken() async {
    try {
      final tokens = await _tokenCoordinator.refreshOnce(() async {
        String? refreshToken;
        try {
          refreshToken = await _tokenStore.readRefreshToken();
        } catch (_) {
          _tokenCoordinator.accessToken = null;
          _tokenCoordinator.onSessionInvalidated?.call();
          rethrow;
        }
        if (refreshToken == null || refreshToken.isEmpty) {
          throw const AuthApiException(
            'Session is unavailable.',
            statusCode: 401,
          );
        }
        try {
          return await _rotate(refreshToken);
        } on AuthApiException catch (error) {
          if (error.statusCode == 400 || error.statusCode == 401) {
            await _invalidate();
          }
          rethrow;
        }
      });
      return tokens.accessToken;
    } on AuthApiException catch (error) {
      if (error.statusCode == 400 || error.statusCode == 401) {
        await _invalidate();
      }
      return null;
    }
  }

  Future<void> logout() async {
    try {
      if (_tokenCoordinator.accessToken != null) {
        await _api.logout(_tokenCoordinator.accessToken!);
      }
    } finally {
      await _invalidate();
    }
  }

  Future<AuthTokens> _rotate(String currentRefreshToken) async {
    final tokens = await _api.refresh(currentRefreshToken);
    await _saveOrRevoke(tokens);
    return tokens;
  }

  Future<void> _saveOrRevoke(AuthTokens tokens) async {
    try {
      await _save(tokens);
    } catch (_) {
      try {
        await _api.logout(tokens.accessToken);
      } catch (_) {
        // Local credentials are still cleared when the server cannot be reached.
      }
      try {
        await _invalidate();
      } catch (_) {
        // The controller is notified even when the secure store itself fails.
      }
      rethrow;
    }
  }

  Future<void> _save(AuthTokens tokens) async {
    await _tokenStore.writeRefreshToken(tokens.refreshToken);
    _tokenCoordinator.accessToken = tokens.accessToken;
    _tokenCoordinator.onRefreshed?.call(tokens);
  }

  Future<void> _invalidate() async {
    _tokenCoordinator.accessToken = null;
    try {
      await _tokenStore.clear();
    } finally {
      _tokenCoordinator.onSessionInvalidated?.call();
    }
  }

  Future<void> register({
    required String fullName,
    required String email,
    required String password,
  }) => _api.register(fullName: fullName, email: email, password: password);

  Future<void> verifyEmail(String token) => _api.verifyEmail(token);
  Future<void> resendVerification(String email) =>
      _api.resendVerification(email);
  Future<void> forgotPassword(String email) => _api.forgotPassword(email);
  Future<void> resetPassword({
    required String token,
    required String password,
  }) => _api.resetPassword(token: token, password: password);

  Future<void> logoutAll(String accessToken) async {
    try {
      await _api.logoutAll(accessToken);
    } finally {
      await _invalidate();
    }
  }
}
