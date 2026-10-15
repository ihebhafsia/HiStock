import 'package:dio/dio.dart';

import 'api_health.dart';

class ApiHealthClient {
  const ApiHealthClient(this._dio);

  final Dio _dio;

  Future<ApiHealth> fetch() async {
    try {
      final response = await _dio.get<Map<String, dynamic>>('health');
      final payload = response.data;
      if (payload == null) {
        throw const HealthCheckException('The health response was empty.');
      }
      return ApiHealth.fromJson(payload);
    } on DioException catch (error) {
      throw HealthCheckException(
        'The API health check could not be completed.',
        cause: error,
      );
    } on FormatException catch (error) {
      throw HealthCheckException(
        'The API returned an invalid health response.',
        cause: error,
      );
    }
  }
}

class HealthCheckException implements Exception {
  const HealthCheckException(this.message, {this.cause});

  final String message;
  final Object? cause;

  @override
  String toString() => 'HealthCheckException: $message';
}
