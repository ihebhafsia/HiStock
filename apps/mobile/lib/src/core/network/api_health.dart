class ApiHealth {
  const ApiHealth({required this.status, this.timestamp, this.version});

  final String status;
  final DateTime? timestamp;
  final String? version;

  bool get isHealthy {
    return switch (status.trim().toLowerCase()) {
      'healthy' || 'ok' || 'up' => true,
      _ => false,
    };
  }

  factory ApiHealth.fromJson(Map<String, dynamic> json) {
    final status = json['status'];
    if (status is! String || status.trim().isEmpty) {
      throw const FormatException('Health response is missing status.');
    }

    final rawTimestamp = json['timestamp'];
    final timestamp = rawTimestamp is String
        ? DateTime.tryParse(rawTimestamp)?.toUtc()
        : null;
    final rawVersion = json['version'];

    return ApiHealth(
      status: status,
      timestamp: timestamp,
      version: rawVersion is String ? rawVersion : null,
    );
  }
}
