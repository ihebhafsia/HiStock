import 'dart:async';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import '../data/catalog_api.dart';

class CatalogScannerScreen extends ConsumerStatefulWidget {
  const CatalogScannerScreen({required this.org, super.key});
  final String org;
  @override
  ConsumerState<CatalogScannerScreen> createState() =>
      _CatalogScannerScreenState();
}

class _CatalogScannerScreenState extends ConsumerState<CatalogScannerScreen> {
  final controller = MobileScannerController(
    formats: [
      BarcodeFormat.ean13,
      BarcodeFormat.ean8,
      BarcodeFormat.upcA,
      BarcodeFormat.code128,
      BarcodeFormat.qrCode,
    ],
    detectionSpeed: DetectionSpeed.noDuplicates,
  );
  final manual = TextEditingController();
  bool lookingUp = false;
  String? message;
  String? missingCode;
  @override
  void dispose() {
    unawaited(controller.dispose());
    manual.dispose();
    super.dispose();
  }

  Future<void> lookup(String raw) async {
    final code = raw.trim();
    if (lookingUp || code.isEmpty || code.length > 160) return;
    setState(() {
      lookingUp = true;
      message = null;
      missingCode = null;
    });
    try {
      final variant = await ref
          .read(catalogApiProvider)
          .barcode(widget.org, code);
      if (!mounted) return;
      final product = variant['product'] as Map<String, dynamic>;
      context.pushReplacement(
        '/organizations/${widget.org}/products/${product['id']}',
      );
    } on DioException catch (error) {
      if (!mounted) return;
      setState(() {
        if (error.response?.statusCode == 404) {
          missingCode = code;
          message = 'No product found for $code';
        } else {
          message = 'Lookup failed. Check your connection and retry.';
        }
      });
    } catch (_) {
      if (mounted) setState(() => message = 'Could not look up this barcode.');
    } finally {
      if (mounted) setState(() => lookingUp = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: const Text('Scan product barcode'),
      actions: [
        IconButton(
          tooltip: 'Toggle torch',
          onPressed: () => unawaited(controller.toggleTorch()),
          icon: const Icon(Icons.flash_on_outlined),
        ),
      ],
    ),
    body: Column(
      children: [
        Expanded(
          child: Stack(
            fit: StackFit.expand,
            children: [
              MobileScanner(
                controller: controller,
                onDetect: (capture) {
                  final raw = capture.barcodes.firstOrNull?.rawValue;
                  if (raw != null) unawaited(lookup(raw));
                },
                errorBuilder: (context, error) => Center(
                  child: Padding(
                    padding: const EdgeInsets.all(20),
                    child: Text(
                      error.errorCode == MobileScannerErrorCode.permissionDenied
                          ? 'Camera permission denied. Enable access in device settings or enter a barcode below.'
                          : 'Camera unavailable. Enter the barcode below.',
                    ),
                  ),
                ),
              ),
              IgnorePointer(
                child: Center(
                  child: Container(
                    width: 240,
                    height: 140,
                    decoration: BoxDecoration(
                      border: Border.all(color: Colors.tealAccent, width: 3),
                      borderRadius: BorderRadius.circular(16),
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            children: [
              TextField(
                controller: manual,
                decoration: const InputDecoration(
                  labelText: 'Enter barcode manually',
                  border: OutlineInputBorder(),
                ),
                onSubmitted: lookup,
              ),
              const SizedBox(height: 8),
              FilledButton(
                onPressed: lookingUp ? null : () => lookup(manual.text),
                child: Text(lookingUp ? 'Looking up…' : 'Look up barcode'),
              ),
              if (message != null) Text(message!, textAlign: TextAlign.center),
              if (missingCode != null)
                TextButton(
                  onPressed: () => context.push(
                    '/organizations/${widget.org}/products/new?barcode=${Uri.encodeComponent(missingCode!)}',
                  ),
                  child: const Text('Create product with this barcode'),
                ),
            ],
          ),
        ),
      ],
    ),
  );
}
