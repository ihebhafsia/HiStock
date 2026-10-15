import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/localization/app_localizations_x.dart';
import '../../../core/widgets/async_state_view.dart';
import '../application/auth_controller.dart';
import '../data/auth_models.dart';

class SessionsScreen extends ConsumerStatefulWidget {
  const SessionsScreen({super.key});

  @override
  ConsumerState<SessionsScreen> createState() => _SessionsScreenState();
}

class _SessionsScreenState extends ConsumerState<SessionsScreen> {
  late Future<List<AuthSessionInfo>> _sessions;

  @override
  void initState() {
    super.initState();
    _sessions = ref.read(authControllerProvider.notifier).loadSessions();
  }

  void _reload() {
    setState(() {
      _sessions = ref.read(authControllerProvider.notifier).loadSessions();
    });
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    return Scaffold(
      appBar: AppBar(title: Text(l10n.authSessionsTitle)),
      body: FutureBuilder<List<AuthSessionInfo>>(
        future: _sessions,
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting) {
            return AppLoadingView(message: l10n.authLoading);
          }
          if (snapshot.hasError) {
            return AppErrorView(
              message: l10n.authGenericError,
              retryLabel: l10n.authSubmit,
              onRetry: _reload,
            );
          }
          final sessions = snapshot.data ?? const <AuthSessionInfo>[];
          if (sessions.isEmpty) {
            return Center(child: Text(l10n.authSessionsTitle));
          }
          return Column(
            children: [
              Expanded(
                child: ListView.separated(
                  padding: const EdgeInsets.all(16),
                  itemCount: sessions.length,
                  separatorBuilder: (context, index) =>
                      const Divider(height: 1),
                  itemBuilder: (context, index) {
                    final session = sessions[index];
                    return ListTile(
                      leading: Icon(
                        session.current ? Icons.phone_iphone : Icons.devices,
                      ),
                      title: Text(
                        session.deviceLabel ??
                            session.platform ??
                            'HiStock device',
                      ),
                      subtitle: Text(
                        session.current
                            ? l10n.authSessionCurrent
                            : session.lastUsedAt.toLocal().toString(),
                      ),
                      trailing: session.current
                          ? null
                          : IconButton(
                              tooltip: l10n.authRevokeAction,
                              onPressed: () async {
                                await ref
                                    .read(authControllerProvider.notifier)
                                    .revokeSession(session.id);
                                if (mounted) _reload();
                              },
                              icon: const Icon(Icons.delete_outline),
                            ),
                    );
                  },
                ),
              ),
              Padding(
                padding: const EdgeInsets.all(16),
                child: OutlinedButton.icon(
                  onPressed: () =>
                      ref.read(authControllerProvider.notifier).logoutAll(),
                  icon: const Icon(Icons.logout),
                  label: Text(l10n.authLogoutAll),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}
