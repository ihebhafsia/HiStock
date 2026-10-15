import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../app/theme/app_colors.dart';
import '../../../app/theme/app_spacing.dart';
import '../../../core/config/app_environment.dart';
import '../../../core/localization/app_localizations_x.dart';
import '../../../core/network/network_providers.dart';
import '../../../core/widgets/async_state_view.dart';

class ApiStatusCard extends ConsumerWidget {
  const ApiStatusCard({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final health = ref.watch(apiHealthProvider);
    final environment = ref.watch(appEnvironmentProvider);

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(AppSpacing.medium),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              context.l10n.apiStatusTitle,
              style: Theme.of(
                context,
              ).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: AppSpacing.medium),
            health.when(
              loading: () => AppLoadingView(
                key: const ValueKey('api-status-loading'),
                message: context.l10n.apiStatusChecking,
                compact: true,
              ),
              data: (result) => _StatusRow(
                key: ValueKey(
                  result.isHealthy
                      ? 'api-status-connected'
                      : 'api-status-unexpected',
                ),
                icon: result.isHealthy ? Icons.check_circle : Icons.warning,
                color: result.isHealthy
                    ? AppColors.emerald600
                    : Theme.of(context).colorScheme.error,
                message: result.isHealthy
                    ? context.l10n.apiStatusConnected
                    : context.l10n.apiStatusUnexpected,
              ),
              error: (error, stackTrace) => AppErrorView(
                key: const ValueKey('api-status-unavailable'),
                icon: Icons.cloud_off,
                message: context.l10n.apiStatusUnavailable,
                retryLabel: context.l10n.apiStatusRetry,
                onRetry: () => ref.invalidate(apiHealthProvider),
                compact: true,
              ),
            ),
            if (environment.isDevelopment) ...[
              const SizedBox(height: AppSpacing.medium),
              Text(
                context.l10n.apiEndpointLabel,
                style: Theme.of(context).textTheme.labelMedium,
              ),
              const SizedBox(height: AppSpacing.xSmall),
              SelectableText(
                environment.apiBaseUrl.toString(),
                style: Theme.of(context).textTheme.bodySmall?.copyWith(
                  color: Theme.of(context).colorScheme.onSurfaceVariant,
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _StatusRow extends StatelessWidget {
  const _StatusRow({
    required this.icon,
    required this.color,
    required this.message,
    super.key,
  });

  final IconData icon;
  final Color color;
  final String message;
  @override
  Widget build(BuildContext context) {
    return Semantics(
      container: true,
      label: message,
      child: Row(
        children: [
          Icon(icon, color: color),
          const SizedBox(width: AppSpacing.small),
          Expanded(
            child: Text(
              message,
              style: Theme.of(
                context,
              ).textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
            ),
          ),
        ],
      ),
    );
  }
}
