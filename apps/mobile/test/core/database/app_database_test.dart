import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:histock_mobile/src/core/database/app_database.dart';

void main() {
  late AppDatabase database;

  setUp(() {
    database = AppDatabase.forTesting(NativeDatabase.memory());
  });

  tearDown(() async {
    await database.close();
  });

  test('stores local settings without business records', () async {
    await database
        .into(database.localSettings)
        .insert(
          LocalSettingsCompanion.insert(key: 'preferred_locale', value: 'ar'),
        );

    final settings = await database.select(database.localSettings).get();

    expect(settings, hasLength(1));
    expect(settings.single.key, 'preferred_locale');
    expect(settings.single.value, 'ar');
    expect(settings.single.updatedAt, isNotNull);
  });
}
