import 'package:flutter/material.dart';

import '../../../core/localization/app_localizations_x.dart';
import '../../../core/widgets/foundation_placeholder_view.dart';
import '../../system_status/presentation/api_status_card.dart';

class DashboardScreen extends StatelessWidget {
  const DashboardScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return FoundationPlaceholderView(
      screenKey: const ValueKey('home-screen'),
      icon: Icons.space_dashboard_outlined,
      title: context.l10n.homeTitle,
      description: context.l10n.homeDescription,
      footer: const ApiStatusCard(),
    );
  }
}
