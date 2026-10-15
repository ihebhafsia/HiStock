import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:histock_mobile/src/app/app.dart';
import 'package:histock_mobile/src/core/network/api_health.dart';
import 'package:histock_mobile/src/core/network/network_providers.dart';
import 'package:integration_test/integration_test.dart';

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('the Android shell opens and navigates', (tester) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          apiHealthProvider.overrideWith(
            (ref) async => const ApiHealth(status: 'ok'),
          ),
        ],
        child: const HiStockApp(),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.byKey(const ValueKey('home-screen')), findsOneWidget);
    await tester.tap(find.byKey(const ValueKey('nav-stock')));
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('stock-screen')), findsOneWidget);
  });
}
