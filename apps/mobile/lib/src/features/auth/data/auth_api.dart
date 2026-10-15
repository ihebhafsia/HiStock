import 'package:dio/dio.dart';

import 'auth_models.dart';

sealed class AuthLoginResult {
  const AuthLoginResult();
}

class AuthLoginSuccess extends AuthLoginResult {
  const AuthLoginSuccess(this.tokens);
  final AuthTokens tokens;
}

class AuthVerificationRequired extends AuthLoginResult {
  const AuthVerificationRequired(this.user);
  final AuthUser user;
}

class AuthApiException implements Exception {
  const AuthApiException(this.message, {this.statusCode, this.code});
  final String message;
  final int? statusCode;
  final String? code;

  @override
  String toString() => message;
}

class AuthApi {
  const AuthApi(this._dio);
  final Dio _dio;

  Future<AuthLoginResult> login({
    required String email,
    required String password,
  }) async {
    final payload = await _post('auth/login', {
      'email': email.trim().toLowerCase(),
      'password': password,
      'deviceLabel': 'HiStock mobile',
      'platform': 'mobile',
    });
    if (payload['verificationRequired'] == true) {
      return AuthVerificationRequired(AuthUser.fromJson(_map(payload['user'])));
    }
    return AuthLoginSuccess(AuthTokens.fromJson(payload));
  }

  Future<AuthTokens> refresh(String refreshToken) async => AuthTokens.fromJson(
    await _post('auth/refresh', {'refreshToken': refreshToken}),
  );

  Future<void> logout(String accessToken) async {
    try {
      await _dio.post<void>(
        'auth/logout',
        options: Options(
          headers: {
            'Authorization': 'Bearer $accessToken',
            'Idempotency-Key': 'mobile-logout',
          },
        ),
      );
    } on DioException catch (error) {
      throw _exception(error);
    }
  }

  Future<void> logoutAll(String accessToken) async {
    try {
      await _dio.post<void>(
        'auth/logout-all',
        options: Options(
          headers: {
            'Authorization': 'Bearer $accessToken',
            'Idempotency-Key': 'mobile-logout-all',
          },
        ),
      );
    } on DioException catch (error) {
      throw _exception(error);
    }
  }

  Future<void> register({
    required String fullName,
    required String email,
    required String password,
  }) async {
    await _post('auth/register', {
      'fullName': fullName.trim(),
      'email': email.trim().toLowerCase(),
      'password': password,
    });
  }

  Future<void> verifyEmail(String token) async =>
      _post('auth/verify-email', {'token': token});

  Future<void> resendVerification(String email) async =>
      _post('auth/resend-verification', {'email': email.trim().toLowerCase()});

  Future<void> forgotPassword(String email) async =>
      _post('auth/forgot-password', {'email': email.trim().toLowerCase()});

  Future<void> resetPassword({
    required String token,
    required String password,
  }) async =>
      _post('auth/reset-password', {'token': token, 'password': password});

  Future<Map<String, dynamic>> _post(
    String path,
    Map<String, Object?> data,
  ) async {
    try {
      final response = await _dio.post<Map<String, dynamic>>(path, data: data);
      return response.data ?? const <String, dynamic>{};
    } on DioException catch (error) {
      throw _exception(error);
    }
  }

  AuthApiException _exception(DioException error) {
    if (error.response == null) {
      return const AuthApiException(
        'Cannot reach the HiStock server. Check that your phone and computer are on the same network and the API is running.',
        code: 'NETWORK_UNREACHABLE',
      );
    }
    final response = error.response?.data;
    final envelope = response is Map<String, dynamic>
        ? response['error']
        : null;
    final code = envelope is Map<String, dynamic> && envelope['code'] is String
        ? envelope['code'] as String
        : null;
    final message =
        envelope is Map<String, dynamic> && envelope['message'] is String
        ? envelope['message'] as String
        : error.response?.statusCode == 404
        ? 'HiStock API was not found at the configured server address. Check the app API URL.'
        : 'We could not complete that request. Please try again.';
    return AuthApiException(
      message,
      statusCode: error.response?.statusCode,
      code: code,
    );
  }

  Map<String, dynamic> _map(Object? value) =>
      value is Map<String, dynamic> ? value : <String, dynamic>{};
}
