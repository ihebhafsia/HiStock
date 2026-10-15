import '../data/auth_models.dart';

enum AuthStatus {
  unauthenticated,
  authenticating,
  authenticated,
  refreshing,
  verificationRequired,
  error,
}

class AuthState {
  const AuthState({
    required this.status,
    this.user,
    this.email,
    this.message,
    this.errorCode,
  });

  final AuthStatus status;
  final AuthUser? user;
  final String? email;
  final String? message;
  final String? errorCode;

  bool get isAuthenticated =>
      status == AuthStatus.authenticated ||
      (status == AuthStatus.refreshing && user != null);
}
