import 'package:dio/dio.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/api/api_client.dart';
import 'report_download_service.dart';

/// A selectable term option for the report-card download.
class ReportTermOption {
  /// The term's real UUID — passed to the backend as `termId`.
  final String id;

  /// Human-readable label, e.g. "Term 1".
  final String label;

  const ReportTermOption({required this.id, required this.label});
}

/// "Download Report Card" button — visible to teacher/admin roles only.
/// Shows a term selector dropdown (backed by real term UUIDs) before
/// downloading the report-card PDF from the backend.
class DownloadReportButton extends ConsumerStatefulWidget {
  final String studentId;
  final String studentName;
  final int academicYear;

  /// Real terms (id + label) the user can generate a report card for. The
  /// selected term's UUID is sent to the backend; the caller supplies these
  /// from the tenant's academic terms so no fabricated/placeholder ids are used.
  final List<ReportTermOption> terms;

  const DownloadReportButton({
    super.key,
    required this.studentId,
    required this.studentName,
    required this.terms,
    this.academicYear = 2026,
  });

  @override
  ConsumerState<DownloadReportButton> createState() =>
      _DownloadReportButtonState();
}

class _DownloadReportButtonState extends ConsumerState<DownloadReportButton> {
  String? _selectedTermId;
  bool _isLoading = false;

  @override
  void initState() {
    super.initState();
    _selectedTermId = widget.terms.isNotEmpty ? widget.terms.first.id : null;
  }

  Future<void> _download() async {
    final termId = _selectedTermId;
    if (termId == null) return;
    setState(() => _isLoading = true);
    try {
      final service = ReportDownloadService(ref.read(apiClientProvider));
      final path = await service.downloadAndOpenReportCard(
        studentId: widget.studentId,
        studentName: widget.studentName,
        termId: termId,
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
          SnackBar(
            content: Text('Could not save file: $e'),
            backgroundColor: Colors.red,
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    // No terms supplied → nothing to generate; surface an honest disabled hint
    // rather than a button that would fail.
    if (widget.terms.isEmpty) {
      return Tooltip(
        message: 'No academic terms available',
        child: OutlinedButton.icon(
          onPressed: null,
          icon: const Icon(Icons.download, size: 18),
          label: const Text('Report Card'),
        ),
      );
    }
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        DropdownButton<String>(
          value: _selectedTermId,
          underline: const SizedBox(),
          items: widget.terms
              .map((t) => DropdownMenuItem(value: t.id, child: Text(t.label)))
              .toList(),
          onChanged: (v) => setState(() => _selectedTermId = v),
        ),
        const SizedBox(width: 8),
        OutlinedButton.icon(
          onPressed: _isLoading ? null : _download,
          icon: _isLoading
              ? const SizedBox(
                  width: 16,
                  height: 16,
                  child: CircularProgressIndicator(strokeWidth: 2),
                )
              : const Icon(Icons.download, size: 18),
          label: Text(_isLoading ? 'Downloading...' : 'Report Card'),
        ),
      ],
    );
  }
}
