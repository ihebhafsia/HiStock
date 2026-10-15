// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Arabic (`ar`).
class AppLocalizationsAr extends AppLocalizations {
  AppLocalizationsAr([String locale = 'ar']) : super(locale);

  @override
  String get appName => 'هاي ستوك';

  @override
  String get navHome => 'الرئيسية';

  @override
  String get navStock => 'المخزون';

  @override
  String get navSales => 'المبيعات';

  @override
  String get navReports => 'التقارير';

  @override
  String get navMore => 'المزيد';

  @override
  String get scanAction => 'مسح';

  @override
  String get foundationLabel => 'معاينة البنية الأساسية';

  @override
  String get homeTitle => 'نظرة عامة على النشاط';

  @override
  String get homeDescription =>
      'ستظهر هنا لمحة عن عملياتك عند إطلاق وحدات هاي ستوك.';

  @override
  String get stockTitle => 'المخزون';

  @override
  String get stockDescription => 'ستُضاف أرصدة المخزون وحركاته في مرحلة لاحقة.';

  @override
  String get salesTitle => 'المبيعات';

  @override
  String get salesDescription =>
      'مسارات البيع والدفع ليست جزءًا من مرحلة البنية الأساسية.';

  @override
  String get reportsTitle => 'التقارير';

  @override
  String get reportsDescription =>
      'ستُربط تحليلات النشاط بعد استقرار الوحدات التشغيلية.';

  @override
  String get moreTitle => 'المزيد';

  @override
  String get moreDescription =>
      'ستُضاف إعدادات النشاط والفريق والاشتراكات في مراحل مخصصة.';

  @override
  String get scanTitle => 'قارئ الباركود';

  @override
  String get scanDescription =>
      'مسح الباركود مخطط له في مرحلة كتالوج المنتجات وليس مفعّلًا بعد.';

  @override
  String get backAction => 'رجوع';

  @override
  String get apiStatusTitle => 'حالة الواجهة البرمجية';

  @override
  String get apiStatusChecking => 'جارٍ التحقق من واجهة هاي ستوك…';

  @override
  String get apiStatusConnected => 'الواجهة البرمجية متصلة';

  @override
  String get apiStatusUnavailable => 'الواجهة البرمجية غير متاحة';

  @override
  String get apiStatusUnexpected => 'أعادت الواجهة البرمجية حالة غير متوقعة.';

  @override
  String get apiStatusRetry => 'إعادة المحاولة';

  @override
  String get apiEndpointLabel => 'نقطة اتصال التطوير';

  @override
  String get routeNotFoundTitle => 'الصفحة غير موجودة';

  @override
  String get routeNotFoundDescription =>
      'هذه الصفحة غير متاحة. عُد إلى شاشة هاي ستوك الرئيسية.';

  @override
  String get returnHomeAction => 'العودة إلى الرئيسية';

  @override
  String get authLoginTitle => 'تسجيل الدخول إلى هاي ستوك';

  @override
  String get authRegisterTitle => 'إنشاء حسابك';

  @override
  String get authEmail => 'البريد الإلكتروني';

  @override
  String get authPassword => 'كلمة المرور';

  @override
  String get authFullName => 'الاسم الكامل';

  @override
  String get authLoginAction => 'تسجيل الدخول';

  @override
  String get authRegisterAction => 'إنشاء حساب';

  @override
  String get authForgotPassword => 'هل نسيت كلمة المرور؟';

  @override
  String get authNoAccount => 'جديد في هاي ستوك؟ أنشئ حسابًا';

  @override
  String get authHaveAccount => 'لديك حساب بالفعل؟ سجّل الدخول';

  @override
  String get authShowPassword => 'إظهار كلمة المرور';

  @override
  String get authHidePassword => 'إخفاء كلمة المرور';

  @override
  String get authGenericError => 'تعذّر إكمال الطلب. يُرجى المحاولة مجددًا.';

  @override
  String get authVerificationRequired =>
      'تحقق من بريدك الإلكتروني قبل تسجيل الدخول.';

  @override
  String get authResendVerification => 'إعادة إرسال رسالة التحقق';

  @override
  String get authVerifyTitle => 'تحقق من بريدك الإلكتروني';

  @override
  String get authForgotTitle => 'إعادة تعيين كلمة المرور';

  @override
  String get authResetTitle => 'اختر كلمة مرور جديدة';

  @override
  String get authProfileTitle => 'ملفك الشخصي';

  @override
  String get authSessionsTitle => 'الجلسات النشطة';

  @override
  String get authLogoutAction => 'تسجيل الخروج';

  @override
  String get authLoading => 'جارٍ استعادة جلستك…';

  @override
  String get authSubmit => 'متابعة';

  @override
  String get authSessionCurrent => 'هذا الجهاز';

  @override
  String get authPasswordHint => 'استخدم 12 حرفًا على الأقل.';

  @override
  String get authProfileAction => 'الملف الشخصي';

  @override
  String get authSessionsAction => 'إدارة الجلسات';

  @override
  String get authRegistrationSent =>
      'إذا كان الحساب مؤهلًا، فستُرسل تعليمات التحقق.';

  @override
  String get authRecoverySent =>
      'إذا كان الحساب مؤهلًا، فستُرسل تعليمات إعادة التعيين.';

  @override
  String get authInvalidCredentials =>
      'البريد الإلكتروني أو كلمة المرور غير صحيحة.';

  @override
  String get authRateLimited => 'محاولات كثيرة. حاول مرة أخرى لاحقًا.';

  @override
  String get authNetworkError => 'تعذّر الوصول إلى خدمة المصادقة.';

  @override
  String get authPasswordMismatch => 'كلمتا المرور غير متطابقتين.';

  @override
  String get authEmailInvalid => 'أدخل عنوان بريد إلكتروني صالحًا.';

  @override
  String get authNameInvalid => 'أدخل حرفين على الأقل.';

  @override
  String get authVerifySuccess =>
      'تم التحقق من بريدك الإلكتروني. يمكنك تسجيل الدخول الآن.';

  @override
  String get authResetSuccess =>
      'تمت إعادة تعيين كلمة المرور. سجّل الدخول باستخدام كلمة المرور الجديدة.';

  @override
  String get authSaveAction => 'حفظ التغييرات';

  @override
  String get authRevokeAction => 'إلغاء';

  @override
  String get authSignedOut => 'تم تسجيل خروجك.';

  @override
  String get authLogoutAll => 'تسجيل الخروج من جميع الأجهزة';
}
