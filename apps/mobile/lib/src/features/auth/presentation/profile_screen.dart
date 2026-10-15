import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/localization/app_localizations_x.dart';
import '../../../core/widgets/async_state_view.dart';
import '../application/auth_controller.dart';
import '../application/auth_state.dart';
import '../data/auth_models.dart';
import 'auth_widgets.dart';

class ProfileScreen extends ConsumerStatefulWidget {
  const ProfileScreen({super.key});

  @override
  ConsumerState<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends ConsumerState<ProfileScreen> {
  late Future<AuthUser> _profile;
  final _name = TextEditingController();
  bool _loadedName = false;
  bool _saved = false;
  bool _saveFailed = false;

  @override
  void initState() {
    super.initState();
    _profile = ref.read(authControllerProvider.notifier).loadProfile();
  }

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(authControllerProvider).asData?.value;
    final busy = auth?.status == AuthStatus.authenticating;
    final l10n = context.l10n;
    return Scaffold(
      appBar: AppBar(title: Text(l10n.authProfileTitle)),
      body: FutureBuilder<AuthUser>(
        future: _profile,
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting) {
            return AppLoadingView(message: l10n.authLoading);
          }
          if (snapshot.hasError || !snapshot.hasData) {
            return AppErrorView(
              message: l10n.authGenericError,
              retryLabel: l10n.authSubmit,
              onRetry: () => setState(() {
                _profile = ref
                    .read(authControllerProvider.notifier)
                    .loadProfile();
              }),
            );
          }
          final user = snapshot.data!;
          if (!_loadedName) {
            _name.text = user.fullName;
            _loadedName = true;
          }
          return ListView(
            padding: const EdgeInsets.all(24),
            children: [
              TextFormField(
                controller: _name,
                textCapitalization: TextCapitalization.words,
                decoration: InputDecoration(labelText: l10n.authFullName),
                validator: (value) => validateFullName(context, value),
              ),
              const SizedBox(height: 16),
              TextFormField(
                initialValue: user.email,
                readOnly: true,
                decoration: InputDecoration(labelText: l10n.authEmail),
              ),
              const SizedBox(height: 24),
              if (_saved)
                Text(l10n.authSaveAction, key: const ValueKey('profile-saved')),
              FilledButton(
                onPressed: busy
                    ? null
                    : () async {
                        if (validateFullName(context, _name.text) != null) {
                          return;
                        }
                        final updated = await ref
                            .read(authControllerProvider.notifier)
                            .updateProfile(_name.text);
                        if (mounted && updated != null) {
                          setState(() {
                            _saved = true;
                            _saveFailed = false;
                            _profile = Future.value(updated);
                          });
                        } else if (mounted) {
                          setState(() => _saveFailed = true);
                        }
                      },
                child: Text(l10n.authSaveAction),
              ),
              if (_saveFailed)
                Padding(
                  padding: const EdgeInsets.only(top: 12),
                  child: Text(
                    l10n.authGenericError,
                    key: const ValueKey('profile-save-error'),
                    style: TextStyle(
                      color: Theme.of(context).colorScheme.error,
                    ),
                  ),
                ),
            ],
          );
        },
      ),
    );
  }
}
