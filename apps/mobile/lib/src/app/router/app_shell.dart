import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../core/localization/app_localizations_x.dart';
import 'app_routes.dart';

class AppShell extends StatelessWidget {
  const AppShell({required this.navigationShell, super.key});

  final StatefulNavigationShell navigationShell;

  @override
  Widget build(BuildContext context) {
    final destinations = _destinations(context);

    return LayoutBuilder(
      builder: (context, constraints) {
        final wideLayout = constraints.maxWidth >= 840;

        return Scaffold(
          body: wideLayout
              ? SafeArea(
                  bottom: false,
                  child: Row(
                    children: [
                      NavigationRail(
                        key: const ValueKey('main-navigation-rail'),
                        labelType: NavigationRailLabelType.all,
                        selectedIndex: navigationShell.currentIndex,
                        onDestinationSelected: _selectBranch,
                        destinations: [
                          for (final destination in destinations)
                            NavigationRailDestination(
                              icon: destination.icon,
                              selectedIcon: destination.selectedIcon,
                              label: Text(destination.label),
                            ),
                        ],
                      ),
                      const VerticalDivider(width: 1),
                      Expanded(child: navigationShell),
                    ],
                  ),
                )
              : navigationShell,
          floatingActionButton: Semantics(
            button: true,
            label: context.l10n.scanAction,
            child: FloatingActionButton.extended(
              key: const ValueKey('scan-action'),
              onPressed: () => context.pushNamed(AppRoute.scanner.name),
              icon: const Icon(Icons.qr_code_scanner),
              label: Text(context.l10n.scanAction),
            ),
          ),
          floatingActionButtonLocation: wideLayout
              ? FloatingActionButtonLocation.endFloat
              : FloatingActionButtonLocation.centerFloat,
          bottomNavigationBar: wideLayout
              ? null
              : NavigationBar(
                  key: const ValueKey('main-navigation-bar'),
                  selectedIndex: navigationShell.currentIndex,
                  onDestinationSelected: _selectBranch,
                  destinations: [
                    for (final destination in destinations)
                      NavigationDestination(
                        key: destination.key,
                        icon: destination.icon,
                        selectedIcon: destination.selectedIcon,
                        label: destination.label,
                      ),
                  ],
                ),
        );
      },
    );
  }

  void _selectBranch(int index) {
    navigationShell.goBranch(
      index,
      initialLocation: index == navigationShell.currentIndex,
    );
  }

  List<_NavigationDestination> _destinations(BuildContext context) => [
    _NavigationDestination(
      key: const ValueKey('nav-home'),
      icon: const Icon(Icons.home_outlined),
      selectedIcon: const Icon(Icons.home),
      label: context.l10n.navHome,
    ),
    _NavigationDestination(
      key: const ValueKey('nav-stock'),
      icon: const Icon(Icons.inventory_2_outlined),
      selectedIcon: const Icon(Icons.inventory_2),
      label: context.l10n.navStock,
    ),
    _NavigationDestination(
      key: const ValueKey('nav-sales'),
      icon: const Icon(Icons.point_of_sale_outlined),
      selectedIcon: const Icon(Icons.point_of_sale),
      label: context.l10n.navSales,
    ),
    _NavigationDestination(
      key: const ValueKey('nav-reports'),
      icon: const Icon(Icons.insert_chart_outlined),
      selectedIcon: const Icon(Icons.insert_chart),
      label: context.l10n.navReports,
    ),
    _NavigationDestination(
      key: const ValueKey('nav-more'),
      icon: const Icon(Icons.more_horiz),
      selectedIcon: const Icon(Icons.more),
      label: context.l10n.navMore,
    ),
  ];
}

class _NavigationDestination {
  const _NavigationDestination({
    required this.key,
    required this.icon,
    required this.selectedIcon,
    required this.label,
  });

  final Key key;
  final Widget icon;
  final Widget selectedIcon;
  final String label;
}
