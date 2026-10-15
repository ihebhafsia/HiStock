import 'package:freezed_annotation/freezed_annotation.dart';

part 'auth_models.freezed.dart';
part 'auth_models.g.dart';

@freezed
abstract class AuthUser with _$AuthUser {
  const factory AuthUser({
    required String id,
    required String email,
    required String fullName,
    required bool emailVerified,
    required String status,
  }) = _AuthUser;

  factory AuthUser.fromJson(Map<String, dynamic> json) =>
      _$AuthUserFromJson(json);
}

@freezed
abstract class AuthTokens with _$AuthTokens {
  const factory AuthTokens({
    required String accessToken,
    required String refreshToken,
    required String tokenType,
    required int expiresIn,
    required AuthUser user,
  }) = _AuthTokens;

  factory AuthTokens.fromJson(Map<String, dynamic> json) =>
      _$AuthTokensFromJson(json);
}

@freezed
abstract class AuthSessionInfo with _$AuthSessionInfo {
  const factory AuthSessionInfo({
    required String id,
    required String? deviceLabel,
    required String? platform,
    required DateTime createdAt,
    required DateTime lastUsedAt,
    required DateTime expiresAt,
    required bool current,
  }) = _AuthSessionInfo;

  factory AuthSessionInfo.fromJson(Map<String, dynamic> json) =>
      _$AuthSessionInfoFromJson(json);
}
