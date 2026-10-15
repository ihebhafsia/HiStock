import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:histock_mobile/src/features/auth/data/auth_models.dart';
import 'package:histock_mobile/src/features/auth/data/auth_token_coordinator.dart';

void main() {
  test('coalesces concurrent refresh attempts into one operation', () async {
    final coordinator = AuthTokenCoordinator();
    final completer = Completer<AuthTokens>();
    var refreshCount = 0;
    Future<AuthTokens> refresh() {
      refreshCount += 1;
      return completer.future;
    }

    final first = coordinator.refreshOnce(refresh);
    final second = coordinator.refreshOnce(refresh);
    expect(refreshCount, 1);

    const tokens = AuthTokens(
      accessToken: 'new-access',
      refreshToken: 'new-refresh',
      tokenType: 'Bearer',
      expiresIn: 600,
      user: AuthUser(
        id: 'user-id',
        email: 'owner@example.test',
        fullName: 'Owner',
        emailVerified: true,
        status: 'ACTIVE',
      ),
    );
    completer.complete(tokens);

    expect(await first, tokens);
    expect(await second, tokens);
    expect(refreshCount, 1);
  });

  test('clears the shared refresh operation after completion', () async {
    final coordinator = AuthTokenCoordinator();
    const tokens = AuthTokens(
      accessToken: 'access',
      refreshToken: 'refresh',
      tokenType: 'Bearer',
      expiresIn: 600,
      user: AuthUser(
        id: 'user-id',
        email: 'owner@example.test',
        fullName: 'Owner',
        emailVerified: true,
        status: 'ACTIVE',
      ),
    );

    await coordinator.refreshOnce(() async => tokens);
    await coordinator.refreshOnce(() async => tokens);

    expect(coordinator.accessToken, isNull);
  });
}
