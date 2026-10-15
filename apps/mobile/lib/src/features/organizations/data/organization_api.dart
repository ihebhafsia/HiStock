import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../auth/data/auth_providers.dart';

final organizationApiProvider = Provider<OrganizationApi>(
  (ref) => OrganizationApi(ref.watch(authenticatedDioProvider)),
);

class OrganizationSummary {
  const OrganizationSummary({
    required this.id,
    required this.name,
    required this.slug,
    required this.role,
    required this.currency,
    required this.country,
    required this.timezone,
    required this.email,
    required this.phone,
    required this.address,
    required this.permissions,
  });
  final String id;
  final String name;
  final String slug;
  final String role;
  final String currency;
  final String country;
  final String timezone;
  final String? email;
  final String? phone;
  final String? address;
  final List<String> permissions;

  factory OrganizationSummary.fromJson(Map<String, dynamic> json) =>
      OrganizationSummary(
        id: json['id'] as String,
        name: json['name'] as String,
        slug: json['slug'] as String,
        role: json['role'] as String? ?? '',
        currency: json['currency'] as String? ?? 'TND',
        country: json['country'] as String? ?? 'TN',
        timezone: json['timezone'] as String? ?? 'Africa/Tunis',
        email: json['email'] as String?,
        phone: json['phone'] as String?,
        address: json['address'] as String?,
        permissions: (json['permissions'] as List<dynamic>? ?? const [])
            .whereType<String>()
            .toList(growable: false),
      );

  bool can(String permission) => permissions.contains(permission);
}

class OrganizationApi {
  const OrganizationApi(this._dio);
  final Dio _dio;

  Future<List<OrganizationSummary>> list() async {
    final response = await _dio.get<Map<String, dynamic>>('organizations');
    return ((response.data?['items'] as List<dynamic>?) ?? const [])
        .whereType<Map<String, dynamic>>()
        .map(OrganizationSummary.fromJson)
        .toList(growable: false);
  }

  Future<OrganizationSummary> get(String id) async {
    final response = await _dio.get<Map<String, dynamic>>('organizations/$id');
    return OrganizationSummary.fromJson(response.data!);
  }

  Future<OrganizationSummary> create({
    required String name,
    required String slug,
    required String country,
    required String currency,
    String? businessType,
  }) async {
    final response = await _dio.post<Map<String, dynamic>>(
      'organizations',
      data: {
        'name': name.trim(),
        'slug': slug.trim().toLowerCase(),
        'country': country.trim().toUpperCase(),
        'currency': currency.trim().toUpperCase(),
        if (businessType?.trim().isNotEmpty == true)
          'businessType': businessType!.trim(),
      },
      options: _mutation(),
    );
    return get(response.data!['id'] as String);
  }

  Future<OrganizationSummary> update(
    String id,
    Map<String, dynamic> changes,
  ) async {
    await _dio.patch<void>(
      'organizations/$id',
      data: changes,
      options: _mutation(),
    );
    return get(id);
  }

  Future<Map<String, dynamic>> members(String id, {int offset = 0}) =>
      _page('organizations/$id/members', offset);
  Future<Map<String, dynamic>> invitations(String id, {int offset = 0}) =>
      _page('organizations/$id/invitations', offset);
  Future<Map<String, dynamic>> auditLogs(String id, {int offset = 0}) =>
      _page('organizations/$id/audit-logs', offset);
  Future<Map<String, dynamic>> roles(String id) async =>
      (await _dio.get<Map<String, dynamic>>('organizations/$id/roles')).data!;
  Future<Map<String, dynamic>> permissions(String id) async =>
      (await _dio.get<Map<String, dynamic>>(
        'organizations/$id/permissions',
      )).data!;

  Future<void> invite(String id, String email, String roleId) async =>
      _dio.post<void>(
        'organizations/$id/invitations',
        data: {'email': email.trim().toLowerCase(), 'roleId': roleId},
        options: _mutation(),
      );
  Future<void> revoke(String id, String invitationId) async =>
      _dio.delete<void>(
        'organizations/$id/invitations/$invitationId',
        options: _mutation(),
      );
  Future<void> resend(String id, String invitationId) async => _dio.post<void>(
    'organizations/$id/invitations/$invitationId/resend',
    options: _mutation(),
  );
  Future<String> accept(String token) async {
    final response = await _dio.post<Map<String, dynamic>>(
      'invitations/accept',
      data: {'token': token},
      options: _mutation(),
    );
    return response.data!['organizationId'] as String;
  }

  Future<void> updateMember(
    String id,
    String memberId,
    Map<String, dynamic> changes,
  ) async => _dio.patch<void>(
    'organizations/$id/members/$memberId',
    data: changes,
    options: _mutation(),
  );
  Future<void> removeMember(String id, String memberId) async =>
      _dio.delete<void>(
        'organizations/$id/members/$memberId',
        options: _mutation(),
      );

  Future<Map<String, dynamic>> _page(String path, int offset) async =>
      (await _dio.get<Map<String, dynamic>>(
        path,
        queryParameters: {'offset': offset, 'limit': 20},
      )).data!;
  Options _mutation() => Options(
    headers: {
      'Idempotency-Key': 'org-${DateTime.now().microsecondsSinceEpoch}',
    },
  );
}
