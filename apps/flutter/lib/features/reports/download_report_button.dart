import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/api/api_client.dart';
import 'report_download_service.dart';

/// "Download Report Card" button — visible to teacher/admin roles only.
/// Shows term selector dropdown before downloading.
class DownloadReportButton extends ConsumerStatefulWidget {
  final String studentId;
  final String studentName;
  final int academicYear;

  const DownloadReportButton({
    super.key,
    required this.studentId,
    required this.studentName,
    this.academicYear = 2026,
  });

  @override
  ConsumerState<DownloadReportButton> createState() => _DownloadReportButtonState();
}

class _DownloadReportButtonState extends ConsumerState<DownloadReportButton> {
  int _selectedTerm = 1;
  bool _isLoading = false;

  Future<void> _download() async {
    setState(() => _isLoading = true);
    try {
      final service = ReportDownloadService(ref.read(apiClientProvider));
      final path = await service.downloadAndOpenReportCard(
        studentId: widget.studentId,
        studentName: widget.studentName,
        term: _selectedTerm,
        academicYear: widget.academicYear,
      );
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Report saved: ${path.split('/').last}')),
        );
      }
    } on ReportNotFoundException catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(e.message), backgroundColor: Colors.orange),
        );
      }
    } on DioException catch (e) {
      if (mounted) {
        final msg = e.type == DioExceptionType.connectionTimeout
            ? 'Taking too long — try again'
            : 'Failed to download report';
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(msg), backgroundColor: Colors.red),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Could not save file: $e'), backgroundColor: Colors.red),
        );
      }
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        DropdownButton<int>(
          value: _selectedTerm,
          underline: const SizedBox(),
          items: [1, 2, 3].map((t) => DropdownMenuItem(value: t, child: Text('Term $t'))).toList(),
          onChanged: (v) => setState(() => _selectedTerm = v!),
        ),
        const SizedBox(width: 8),
        OutlinedButton.icon(
          onPressed: _isLoading ? null : _download,
          icon: _isLoading
              ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2))
              : const Icon(Icons.download, size: 18),
          label: Text(_isLoading ? 'Downloading...' : 'Report Card'),
        ),
      ],
    );
  }
}
