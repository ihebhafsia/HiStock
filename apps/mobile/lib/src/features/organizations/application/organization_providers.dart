import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../auth/application/auth_controller.dart';
import '../data/organization_api.dart';

final organizationsProvider = FutureProvider<List<OrganizationSummary>>((
  ref,
) async {
  final userId = ref.watch(
    authControllerProvider.select((value) => value.asData?.value.user?.id),
  );
  if (userId == null) return const [];
  return ref.watch(organizationApiProvider).list();
});

final activeOrganizationProvider =
    NotifierProvider<ActiveOrganizationController, String?>(
      ActiveOrganizationController.new,
    );

class ActiveOrganizationController extends Notifier<String?> {
  @override
  String? build() {
    ref.watch(
      authControllerProvider.select((value) => value.asData?.value.user?.id),
    );
    return null;
  }

  Future<void> select(String id) async {
    await ref
        .read(organizationApiProvider)
        .get(id); // Membership checked by the server.
    final previous = state;
    if (previous == id) return;
    state = id;
    if (previous != null) {
      ref.invalidate(organizationSettingsProvider(previous));
      ref.invalidate(organizationMembersProvider(previous));
      ref.invalidate(organizationInvitationsProvider(previous));
      ref.invalidate(rolesProvider(previous));
      ref.invalidate(permissionsProvider(previous));
      ref.invalidate(auditLogsProvider(previous));
    }
  }
}

final organizationSettingsProvider =
    FutureProvider.family<OrganizationSummary, String>(
      (ref, id) => ref.watch(organizationApiProvider).get(id),
    );
final organizationMembersProvider =
    FutureProvider.family<Map<String, dynamic>, String>(
      (ref, id) => ref.watch(organizationApiProvider).members(id),
    );
final organizationInvitationsProvider =
    FutureProvider.family<Map<String, dynamic>, String>(
      (ref, id) => ref.watch(organizationApiProvider).invitations(id),
    );
final rolesProvider = FutureProvider.family<Map<String, dynamic>, String>(
  (ref, id) => ref.watch(organizationApiProvider).roles(id),
);
final permissionsProvider = FutureProvider.family<Map<String, dynamic>, String>(
  (ref, id) => ref.watch(organizationApiProvider).permissions(id),
);
final auditLogsProvider = FutureProvider.family<Map<String, dynamic>, String>(
  (ref, id) => ref.watch(organizationApiProvider).auditLogs(id),
);
