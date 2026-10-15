import 'package:flutter/material.dart';

import '../../../core/localization/app_localizations_x.dart';
import '../../../core/widgets/foundation_placeholder_view.dart';

class ReportsScreen extends StatelessWidget {
  const ReportsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return FoundationPlaceholderView(
      screenKey: const ValueKey('reports-screen'),
      icon: Icons.insert_chart_outlined,
      title: context.l10n.reportsTitle,
      description: context.l10n.reportsDescription,
    );
  }
}
