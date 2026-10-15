import 'package:flutter/material.dart';

import '../../../app/theme/app_spacing.dart';
import '../../../core/localization/app_localizations_x.dart';
import '../application/auth_state.dart';

class AuthPageFrame extends StatelessWidget {
  const AuthPageFrame({
    required this.title,
    required this.child,
    this.subtitle,
    this.footer,
    super.key,
  });

  final String title;
  final String? subtitle;
  final Widget child;
  final Widget? footer;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 460),
            child: ListView(
              shrinkWrap: true,
              padding: const EdgeInsets.all(AppSpacing.large),
              children: [
                Text(
                  context.l10n.appName,
                  style: Theme.of(context).textTheme.labelLarge?.copyWith(
                    color: Theme.of(context).colorScheme.primary,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: AppSpacing.large),
                Text(
                  title,
                  style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                    fontWeight: FontWeight.w800,
                  ),
                ),
                if (subtitle != null) ...[
                  const SizedBox(height: AppSpacing.small),
                  Text(
                    subtitle!,
                    style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                      color: Theme.of(context).colorScheme.onSurfaceVariant,
                    ),
                  ),
                ],
                const SizedBox(height: AppSpacing.large),
                child,
                if (footer != null) ...[
                  const SizedBox(height: AppSpacing.large),
                  footer!,
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

String? authErrorText(BuildContext context, AuthState? state) {
  if (state?.status != AuthStatus.error) return null;
  return switch (state?.errorCode) {
    'INVALID_CREDENTIALS' => context.l10n.authInvalidCredentials,
    'RATE_LIMITED' => context.l10n.authRateLimited,
    'NETWORK_UNREACHABLE' => state?.message ?? context.l10n.authNetworkError,
    _ => state?.message ?? context.l10n.authGenericError,
  };
}

Widget authErrorBanner(BuildContext context, String? message) {
  if (message == null) return const SizedBox.shrink();
  return Semantics(
    liveRegion: true,
    child: Container(
      margin: const EdgeInsets.only(bottom: AppSpacing.medium),
      padding: const EdgeInsets.all(AppSpacing.medium),
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.errorContainer,
        borderRadius: BorderRadius.circular(AppRadii.medium),
      ),
      child: Text(
        message,
        style: TextStyle(color: Theme.of(context).colorScheme.onErrorContainer),
      ),
    ),
  );
}

String? validateEmail(BuildContext context, String? value) {
  final email = value?.trim() ?? '';
  if (!RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$').hasMatch(email)) {
    return context.l10n.authEmailInvalid;
  }
  return null;
}

String? validateFullName(BuildContext context, String? value) {
  if ((value?.trim().length ?? 0) < 2) return context.l10n.authNameInvalid;
  return null;
}

String? validatePassword(BuildContext context, String? value) {
  if ((value?.length ?? 0) < 12) return context.l10n.authPasswordHint;
  return null;
}
