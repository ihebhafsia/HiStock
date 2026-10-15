import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../organizations/application/organization_providers.dart';
import '../data/catalog_api.dart';

final catalogProductsProvider =
    FutureProvider.family<Map<String, dynamic>, String>((ref, org) async {
      final active = ref.watch(activeOrganizationProvider);
      if (active != org) return {'items': <dynamic>[], 'total': 0};
      return ref.watch(catalogApiProvider).products(org);
    });
final catalogCategoriesProvider =
    FutureProvider.family<Map<String, dynamic>, String>((ref, org) async {
      if (ref.watch(activeOrganizationProvider) != org) {
        return {'items': <dynamic>[]};
      }
      return ref.watch(catalogApiProvider).categories(org);
    });
