import 'package:dio/dio.dart';

import 'auth_models.dart';

class AuthenticatedApi {
  const AuthenticatedApi(this._dio);
  final Dio _dio;

  Future<AuthUser> me() async {
    final response = await _dio.get<Map<String, dynamic>>('auth/me');
    return AuthUser.fromJson(response.data!);
  }

  Future<AuthUser> updateProfile(String fullName) async {
    final response = await _dio.patch<Map<String, dynamic>>(
      'users/me',
      data: {'fullName': fullName},
      options: Options(
        headers: {
          'Idempotency-Key': 'profile-${DateTime.now().microsecondsSinceEpoch}',
        },
      ),
    );
    return AuthUser.fromJson(response.data!);
  }

  Future<List<AuthSessionInfo>> sessions() async {
    final response = await _dio.get<List<dynamic>>('auth/sessions');
    return (response.data ?? const <dynamic>[])
        .whereType<Map<String, dynamic>>()
        .map(AuthSessionInfo.fromJson)
        .toList(growable: false);
  }

  Future<void> revokeSession(String id) async {
    await _dio.delete<void>(
      'auth/sessions/$id',
      options: Options(
        headers: {
          'Idempotency-Key':
              'revoke-$id-${DateTime.now().microsecondsSinceEpoch}',
        },
      ),
    );
  }
}
