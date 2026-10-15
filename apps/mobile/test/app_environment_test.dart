import 'package:flutter_test/flutter_test.dart';
import 'package:histock_mobile/src/core/config/app_environment.dart';

void main() {
  test('development targets the Android emulator host on API port 3001', () {
    final environment = AppEnvironment.fromValues(flavorName: 'development');
    expect(environment.apiBaseUrl.toString(), 'http://10.0.2.2:3001/api/v1');
    expect(environment.dioBaseUrl, 'http://10.0.2.2:3001/api/v1/');
  });

  test('nondevelopment requires an explicit HTTPS endpoint', () {
    expect(
      () => AppEnvironment.fromValues(flavorName: 'production'),
      throwsStateError,
    );
    expect(
      () => AppEnvironment.fromValues(
        flavorName: 'production',
        apiBaseUrl: 'http://api.example.com/api/v1',
      ),
      throwsArgumentError,
    );
    expect(
      AppEnvironment.fromValues(
        flavorName: 'production',
        apiBaseUrl: 'https://api.example.com/api/v1',
      ).apiBaseUrl.scheme,
      'https',
    );
  });
}
