import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/intl.dart' as intl;

import 'app_localizations_ar.dart';
import 'app_localizations_en.dart';
import 'app_localizations_fr.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of AppLocalizations
/// returned by `AppLocalizations.of(context)`.
///
/// Applications need to include `AppLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'generated/app_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: AppLocalizations.localizationsDelegates,
///   supportedLocales: AppLocalizations.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the AppLocalizations.supportedLocales
/// property.
abstract class AppLocalizations {
  AppLocalizations(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static AppLocalizations of(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations)!;
  }

  static const LocalizationsDelegate<AppLocalizations> delegate =
      _AppLocalizationsDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegate, GlobalCupertinoLocalizations.delegate,
  /// and GlobalWidgetsLocalizations.delegate.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates =
      <LocalizationsDelegate<dynamic>>[
        delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
      ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[
    Locale('ar'),
    Locale('en'),
    Locale('fr'),
  ];

  /// No description provided for @appName.
  ///
  /// In en, this message translates to:
  /// **'HiStock'**
  String get appName;

  /// No description provided for @navHome.
  ///
  /// In en, this message translates to:
  /// **'Home'**
  String get navHome;

  /// No description provided for @navStock.
  ///
  /// In en, this message translates to:
  /// **'Stock'**
  String get navStock;

  /// No description provided for @navSales.
  ///
  /// In en, this message translates to:
  /// **'Sales'**
  String get navSales;

  /// No description provided for @navReports.
  ///
  /// In en, this message translates to:
  /// **'Reports'**
  String get navReports;

  /// No description provided for @navMore.
  ///
  /// In en, this message translates to:
  /// **'More'**
  String get navMore;

  /// No description provided for @scanAction.
  ///
  /// In en, this message translates to:
  /// **'Scan'**
  String get scanAction;

  /// No description provided for @foundationLabel.
  ///
  /// In en, this message translates to:
  /// **'Foundation preview'**
  String get foundationLabel;

  /// No description provided for @homeTitle.
  ///
  /// In en, this message translates to:
  /// **'Business overview'**
  String get homeTitle;

  /// No description provided for @homeDescription.
  ///
  /// In en, this message translates to:
  /// **'Your operational snapshot will appear here as HiStock modules are delivered.'**
  String get homeDescription;

  /// No description provided for @stockTitle.
  ///
  /// In en, this message translates to:
  /// **'Stock'**
  String get stockTitle;

  /// No description provided for @stockDescription.
  ///
  /// In en, this message translates to:
  /// **'Inventory balances and stock movements will be introduced in a later phase.'**
  String get stockDescription;

  /// No description provided for @salesTitle.
  ///
  /// In en, this message translates to:
  /// **'Sales'**
  String get salesTitle;

  /// No description provided for @salesDescription.
  ///
  /// In en, this message translates to:
  /// **'Sales and checkout workflows are not part of the foundation phase.'**
  String get salesDescription;

  /// No description provided for @reportsTitle.
  ///
  /// In en, this message translates to:
  /// **'Reports'**
  String get reportsTitle;

  /// No description provided for @reportsDescription.
  ///
  /// In en, this message translates to:
  /// **'Business analytics will be connected after transactional modules are reliable.'**
  String get reportsDescription;

  /// No description provided for @moreTitle.
  ///
  /// In en, this message translates to:
  /// **'More'**
  String get moreTitle;

  /// No description provided for @moreDescription.
  ///
  /// In en, this message translates to:
  /// **'Business settings, team access, and subscriptions will arrive in dedicated phases.'**
  String get moreDescription;

  /// No description provided for @scanTitle.
  ///
  /// In en, this message translates to:
  /// **'Barcode scanner'**
  String get scanTitle;

  /// No description provided for @scanDescription.
  ///
  /// In en, this message translates to:
  /// **'Barcode scanning is planned for the product catalog phase and is not active yet.'**
  String get scanDescription;

  /// No description provided for @backAction.
  ///
  /// In en, this message translates to:
  /// **'Back'**
  String get backAction;

  /// No description provided for @apiStatusTitle.
  ///
  /// In en, this message translates to:
  /// **'API status'**
  String get apiStatusTitle;

  /// No description provided for @apiStatusChecking.
  ///
  /// In en, this message translates to:
  /// **'Checking the HiStock API…'**
  String get apiStatusChecking;

  /// No description provided for @apiStatusConnected.
  ///
  /// In en, this message translates to:
  /// **'API connected'**
  String get apiStatusConnected;

  /// No description provided for @apiStatusUnavailable.
  ///
  /// In en, this message translates to:
  /// **'API unavailable'**
  String get apiStatusUnavailable;

  /// No description provided for @apiStatusUnexpected.
  ///
  /// In en, this message translates to:
  /// **'The API returned an unexpected health response.'**
  String get apiStatusUnexpected;

  /// No description provided for @apiStatusRetry.
  ///
  /// In en, this message translates to:
  /// **'Retry'**
  String get apiStatusRetry;

  /// No description provided for @apiEndpointLabel.
  ///
  /// In en, this message translates to:
  /// **'Development endpoint'**
  String get apiEndpointLabel;

  /// No description provided for @routeNotFoundTitle.
  ///
  /// In en, this message translates to:
  /// **'Page not found'**
  String get routeNotFoundTitle;

  /// No description provided for @routeNotFoundDescription.
  ///
  /// In en, this message translates to:
  /// **'This page is unavailable. Return to the HiStock home screen.'**
  String get routeNotFoundDescription;

  /// No description provided for @returnHomeAction.
  ///
  /// In en, this message translates to:
  /// **'Return home'**
  String get returnHomeAction;

  /// No description provided for @authLoginTitle.
  ///
  /// In en, this message translates to:
  /// **'Sign in to HiStock'**
  String get authLoginTitle;

  /// No description provided for @authRegisterTitle.
  ///
  /// In en, this message translates to:
  /// **'Create your account'**
  String get authRegisterTitle;

  /// No description provided for @authEmail.
  ///
  /// In en, this message translates to:
  /// **'Email address'**
  String get authEmail;

  /// No description provided for @authPassword.
  ///
  /// In en, this message translates to:
  /// **'Password'**
  String get authPassword;

  /// No description provided for @authFullName.
  ///
  /// In en, this message translates to:
  /// **'Full name'**
  String get authFullName;

  /// No description provided for @authLoginAction.
  ///
  /// In en, this message translates to:
  /// **'Sign in'**
  String get authLoginAction;

  /// No description provided for @authRegisterAction.
  ///
  /// In en, this message translates to:
  /// **'Create account'**
  String get authRegisterAction;

  /// No description provided for @authForgotPassword.
  ///
  /// In en, this message translates to:
  /// **'Forgot password?'**
  String get authForgotPassword;

  /// No description provided for @authNoAccount.
  ///
  /// In en, this message translates to:
  /// **'New to HiStock? Create an account'**
  String get authNoAccount;

  /// No description provided for @authHaveAccount.
  ///
  /// In en, this message translates to:
  /// **'Already have an account? Sign in'**
  String get authHaveAccount;

  /// No description provided for @authShowPassword.
  ///
  /// In en, this message translates to:
  /// **'Show password'**
  String get authShowPassword;

  /// No description provided for @authHidePassword.
  ///
  /// In en, this message translates to:
  /// **'Hide password'**
  String get authHidePassword;

  /// No description provided for @authGenericError.
  ///
  /// In en, this message translates to:
  /// **'We could not complete that request. Please try again.'**
  String get authGenericError;

  /// No description provided for @authVerificationRequired.
  ///
  /// In en, this message translates to:
  /// **'Verify your email before signing in.'**
  String get authVerificationRequired;

  /// No description provided for @authResendVerification.
  ///
  /// In en, this message translates to:
  /// **'Resend verification email'**
  String get authResendVerification;

  /// No description provided for @authVerifyTitle.
  ///
  /// In en, this message translates to:
  /// **'Verify your email'**
  String get authVerifyTitle;

  /// No description provided for @authForgotTitle.
  ///
  /// In en, this message translates to:
  /// **'Reset your password'**
  String get authForgotTitle;

  /// No description provided for @authResetTitle.
  ///
  /// In en, this message translates to:
  /// **'Choose a new password'**
  String get authResetTitle;

  /// No description provided for @authProfileTitle.
  ///
  /// In en, this message translates to:
  /// **'Your profile'**
  String get authProfileTitle;

  /// No description provided for @authSessionsTitle.
  ///
  /// In en, this message translates to:
  /// **'Active sessions'**
  String get authSessionsTitle;

  /// No description provided for @authLogoutAction.
  ///
  /// In en, this message translates to:
  /// **'Sign out'**
  String get authLogoutAction;

  /// No description provided for @authLoading.
  ///
  /// In en, this message translates to:
  /// **'Restoring your session…'**
  String get authLoading;

  /// No description provided for @authSubmit.
  ///
  /// In en, this message translates to:
  /// **'Continue'**
  String get authSubmit;

  /// No description provided for @authSessionCurrent.
  ///
  /// In en, this message translates to:
  /// **'This device'**
  String get authSessionCurrent;

  /// No description provided for @authPasswordHint.
  ///
  /// In en, this message translates to:
  /// **'Use at least 12 characters.'**
  String get authPasswordHint;

  /// No description provided for @authProfileAction.
  ///
  /// In en, this message translates to:
  /// **'Profile'**
  String get authProfileAction;

  /// No description provided for @authSessionsAction.
  ///
  /// In en, this message translates to:
  /// **'Manage sessions'**
  String get authSessionsAction;

  /// No description provided for @authRegistrationSent.
  ///
  /// In en, this message translates to:
  /// **'If an eligible account exists, verification instructions will be sent.'**
  String get authRegistrationSent;

  /// No description provided for @authRecoverySent.
  ///
  /// In en, this message translates to:
  /// **'If an eligible account exists, reset instructions will be sent.'**
  String get authRecoverySent;

  /// No description provided for @authInvalidCredentials.
  ///
  /// In en, this message translates to:
  /// **'Email or password is incorrect.'**
  String get authInvalidCredentials;

  /// No description provided for @authRateLimited.
  ///
  /// In en, this message translates to:
  /// **'Too many attempts. Try again later.'**
  String get authRateLimited;

  /// No description provided for @authNetworkError.
  ///
  /// In en, this message translates to:
  /// **'The authentication service could not be reached.'**
  String get authNetworkError;

  /// No description provided for @authPasswordMismatch.
  ///
  /// In en, this message translates to:
  /// **'Passwords do not match.'**
  String get authPasswordMismatch;

  /// No description provided for @authEmailInvalid.
  ///
  /// In en, this message translates to:
  /// **'Enter a valid email address.'**
  String get authEmailInvalid;

  /// No description provided for @authNameInvalid.
  ///
  /// In en, this message translates to:
  /// **'Enter at least two characters.'**
  String get authNameInvalid;

  /// No description provided for @authVerifySuccess.
  ///
  /// In en, this message translates to:
  /// **'Your email is verified. You can sign in now.'**
  String get authVerifySuccess;

  /// No description provided for @authResetSuccess.
  ///
  /// In en, this message translates to:
  /// **'Your password has been reset. Sign in with your new password.'**
  String get authResetSuccess;

  /// No description provided for @authSaveAction.
  ///
  /// In en, this message translates to:
  /// **'Save changes'**
  String get authSaveAction;

  /// No description provided for @authRevokeAction.
  ///
  /// In en, this message translates to:
  /// **'Revoke'**
  String get authRevokeAction;

  /// No description provided for @authSignedOut.
  ///
  /// In en, this message translates to:
  /// **'You have been signed out.'**
  String get authSignedOut;

  /// No description provided for @authLogoutAll.
  ///
  /// In en, this message translates to:
  /// **'Sign out all devices'**
  String get authLogoutAll;
}

class _AppLocalizationsDelegate
    extends LocalizationsDelegate<AppLocalizations> {
  const _AppLocalizationsDelegate();

  @override
  Future<AppLocalizations> load(Locale locale) {
    return SynchronousFuture<AppLocalizations>(lookupAppLocalizations(locale));
  }

  @override
  bool isSupported(Locale locale) =>
      <String>['ar', 'en', 'fr'].contains(locale.languageCode);

  @override
  bool shouldReload(_AppLocalizationsDelegate old) => false;
}

AppLocalizations lookupAppLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'ar':
      return AppLocalizationsAr();
    case 'en':
      return AppLocalizationsEn();
    case 'fr':
      return AppLocalizationsFr();
  }

  throw FlutterError(
    'AppLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
