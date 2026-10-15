import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../core/localization/app_localizations_x.dart';
import '../theme/app_spacing.dart';
import 'app_routes.dart';

class RouteErrorScreen extends StatelessWidget {
  const RouteErrorScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      key: const ValueKey('route-error-screen'),
      body: SafeArea(
        child: Center(
          child: Padding(
            padding: const EdgeInsets.all(AppSpacing.large),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  Icons.explore_off_outlined,
                  size: 64,
                  color: Theme.of(context).colorScheme.primary,
                ),
                const SizedBox(height: AppSpacing.large),
                Text(
                  context.l10n.routeNotFoundTitle,
                  textAlign: TextAlign.center,
                  style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: AppSpacing.small),
                Text(
                  context.l10n.routeNotFoundDescription,
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: AppSpacing.large),
                FilledButton.icon(
                  onPressed: () => context.goNamed(AppRoute.home.name),
                  icon: const Icon(Icons.home_outlined),
                  label: Text(context.l10n.returnHomeAction),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
