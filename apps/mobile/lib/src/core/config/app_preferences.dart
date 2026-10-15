import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

final appLocaleProvider = Provider<Locale?>((ref) => null);

final appThemeModeProvider = Provider<ThemeMode>((ref) => ThemeMode.system);
