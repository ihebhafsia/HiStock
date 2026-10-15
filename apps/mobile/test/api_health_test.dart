import 'package:flutter_test/flutter_test.dart';
import 'package:histock_mobile/src/core/network/api_health.dart';

void main() {
  test('parses a versioned API health response', () {
    final health = ApiHealth.fromJson({
      'status': 'ok',
      'version': '1',
      'timestamp': '2026-10-13T08:00:00.000Z',
    });
    expect(health.isHealthy, isTrue);
    expect(health.version, '1');
    expect(health.timestamp?.isUtc, isTrue);
  });

  test('rejects a health response without status', () {
    expect(() => ApiHealth.fromJson({'version': '1'}), throwsFormatException);
  });
}
