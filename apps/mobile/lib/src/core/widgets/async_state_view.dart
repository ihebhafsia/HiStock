import 'package:flutter/material.dart';

import '../../app/theme/app_spacing.dart';

class AppLoadingView extends StatelessWidget {
  const AppLoadingView({
    required this.message,
    this.compact = false,
    super.key,
  });

  final String message;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final colorScheme = Theme.of(context).colorScheme;
    final indicator = SizedBox.square(
      dimension: 22,
      child: CircularProgressIndicator(
        strokeWidth: 2.5,
        color: colorScheme.primary,
      ),
    );
    final content = Row(
      children: [
        indicator,
        const SizedBox(width: AppSpacing.small),
        Expanded(
          child: Text(message, style: Theme.of(context).textTheme.bodyMedium),
        ),
      ],
    );

    return Semantics(
      liveRegion: true,
      label: message,
      child: compact
          ? content
          : Center(
              child: Padding(
                padding: const EdgeInsets.all(AppSpacing.large),
                child: content,
              ),
            ),
    );
  }
}

class AppErrorView extends StatelessWidget {
  const AppErrorView({
    required this.message,
    this.retryLabel,
    this.onRetry,
    this.icon = Icons.error_outline,
    this.compact = false,
    super.key,
  });

  final String message;
  final String? retryLabel;
  final VoidCallback? onRetry;
  final IconData icon;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final colorScheme = Theme.of(context).colorScheme;
    final content = Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: compact
          ? CrossAxisAlignment.start
          : CrossAxisAlignment.center,
      children: [
        Row(
          children: [
            Icon(icon, color: colorScheme.error),
            const SizedBox(width: AppSpacing.small),
            Expanded(
              child: Text(
                message,
                textAlign: compact ? TextAlign.start : TextAlign.center,
                style: Theme.of(context).textTheme.bodyMedium,
              ),
            ),
          ],
        ),
        if (retryLabel != null && onRetry != null) ...[
          const SizedBox(height: AppSpacing.small),
          OutlinedButton.icon(
            onPressed: onRetry,
            icon: const Icon(Icons.refresh),
            label: Text(retryLabel!),
          ),
        ],
      ],
    );

    return Semantics(
      liveRegion: true,
      label: message,
      child: compact
          ? content
          : Center(
              child: Padding(
                padding: const EdgeInsets.all(AppSpacing.large),
                child: content,
              ),
            ),
    );
  }
}
