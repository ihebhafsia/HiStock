import 'package:flutter/material.dart';

import '../../../core/localization/app_localizations_x.dart';
import '../../../core/widgets/foundation_placeholder_view.dart';

class InventoryScreen extends StatelessWidget {
  const InventoryScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return FoundationPlaceholderView(
      screenKey: const ValueKey('stock-screen'),
      icon: Icons.inventory_2_outlined,
      title: context.l10n.stockTitle,
      description: context.l10n.stockDescription,
    );
  }
}
