import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../app/router/app_routes.dart';
import '../../../core/localization/app_localizations_x.dart';
import '../../../features/auth/application/auth_controller.dart';

class MoreScreen extends ConsumerWidget {
  const MoreScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = context.l10n;
    return Scaffold(
      key: const ValueKey('more-screen'),
      appBar: AppBar(title: Text(l10n.moreTitle)),
      body: ListView(
        children: [
          ListTile(
            leading: const Icon(Icons.business_outlined),
            title: Text(switch (Localizations.localeOf(context).languageCode) {
              'fr' => 'Organisations',
              'ar' => 'المؤسسات',
              _ => 'Organizations',
            }),
            onTap: () => context.push('/organizations'),
          ),
          ListTile(
            leading: const Icon(Icons.person_outline),
            title: Text(l10n.authProfileAction),
            onTap: () => context.push(AppRoute.profile.path),
          ),
          ListTile(
            leading: const Icon(Icons.devices_outlined),
            title: Text(l10n.authSessionsAction),
            onTap: () => context.push(AppRoute.sessions.path),
          ),
          ListTile(
            leading: const Icon(Icons.tune_outlined),
            title: Text(l10n.moreTitle),
            subtitle: Text(l10n.moreDescription),
          ),
          ListTile(
            leading: const Icon(Icons.logout),
            title: Text(l10n.authLogoutAction),
            onTap: () => ref.read(authControllerProvider.notifier).logout(),
          ),
        ],
      ),
    );
  }
}
