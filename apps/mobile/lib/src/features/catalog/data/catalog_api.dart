import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../auth/data/auth_providers.dart';

final catalogApiProvider = Provider<CatalogApi>(
  (ref) => CatalogApi(ref.watch(authenticatedDioProvider)),
);

class CatalogApi {
  const CatalogApi(this.dio);
  final Dio dio;
  String base(String org) => 'organizations/$org';
  Future<Map<String, dynamic>> products(
    String org, {
    String q = '',
    String? status,
    int offset = 0,
  }) async {
    final response = await dio.get<Map<String, dynamic>>(
      '${base(org)}/products',
      queryParameters: {
        'q': q,
        if (status != null) 'status': status,
        'offset': offset,
        'limit': 25,
      },
    );
    return response.data!;
  }

  Future<Map<String, dynamic>> product(String org, String id) async =>
      (await dio.get<Map<String, dynamic>>('${base(org)}/products/$id')).data!;
  Future<Map<String, dynamic>> create(
    String org,
    Map<String, dynamic> data,
  ) async => (await dio.post<Map<String, dynamic>>(
    '${base(org)}/products',
    data: data,
  )).data!;
  Future<Map<String, dynamic>> update(
    String org,
    String id,
    Map<String, dynamic> data,
  ) async => (await dio.patch<Map<String, dynamic>>(
    '${base(org)}/products/$id',
    data: data,
  )).data!;
  Future<void> archive(String org, String id) async =>
      dio.delete<void>('${base(org)}/products/$id');
  Future<void> restore(String org, String id) async =>
      dio.post<void>('${base(org)}/products/$id/restore');
  Future<Map<String, dynamic>> categories(String org) async =>
      (await dio.get<Map<String, dynamic>>('${base(org)}/categories')).data!;
  Future<Map<String, dynamic>> createCategory(
    String org,
    Map<String, dynamic> data,
  ) async => (await dio.post<Map<String, dynamic>>(
    '${base(org)}/categories',
    data: data,
  )).data!;
  Future<void> archiveCategory(String org, String id) async =>
      dio.delete<void>('${base(org)}/categories/$id');
  Future<Map<String, dynamic>> units(String org) async =>
      (await dio.get<Map<String, dynamic>>('${base(org)}/units')).data!;
  Future<Map<String, dynamic>> barcode(String org, String code) async =>
      (await dio.get<Map<String, dynamic>>(
        '${base(org)}/products/barcode/${Uri.encodeComponent(code)}',
      )).data!;
  Future<Map<String, dynamic>> addVariant(
    String org,
    String productId,
    Map<String, dynamic> data,
  ) async => (await dio.post<Map<String, dynamic>>(
    '${base(org)}/products/$productId/variants',
    data: data,
  )).data!;
}
