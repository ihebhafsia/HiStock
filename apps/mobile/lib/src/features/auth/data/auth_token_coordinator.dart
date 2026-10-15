import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'auth_models.dart';

class AuthTokenCoordinator {
  String? accessToken;
  Future<AuthTokens>? _refreshOperation;
  void Function()? onRefreshing;
  void Function(AuthTokens tokens)? onRefreshed;
  void Function()? onSessionInvalidated;

  Future<AuthTokens> refreshOnce(Future<AuthTokens> Function() refresh) {
    final existing = _refreshOperation;
    if (existing != null) return existing;
    onRefreshing?.call();
    final operation = refresh();
    _refreshOperation = operation;
    return operation.whenComplete(() => _refreshOperation = null);
  }
}

final authTokenCoordinatorProvider = Provider<AuthTokenCoordinator>(
  (ref) => AuthTokenCoordinator(),
);
