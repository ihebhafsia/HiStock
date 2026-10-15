import 'package:flutter/material.dart';

import '../../../core/localization/app_localizations_x.dart';
import '../../../core/widgets/foundation_placeholder_view.dart';

class SalesScreen extends StatelessWidget {
  const SalesScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return FoundationPlaceholderView(
      screenKey: const ValueKey('sales-screen'),
      icon: Icons.point_of_sale_outlined,
      title: context.l10n.salesTitle,
      description: context.l10n.salesDescription,
    );
  }
}
