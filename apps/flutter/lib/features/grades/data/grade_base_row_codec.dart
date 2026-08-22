import '../domain/grade_letter_display.dart';
import '../providers/grade_base_versions.dart';
import 'grade_pending_overlay.dart';

/// Encodes the authoritative server grade rows an offline snapshot carries.
///
/// The tenant-scale letter the server stored is part of that row. Dropping it
/// here forced the reader to invent one from a global A-F ladder, which
/// relabelled every pre-filled row of a school whose scale (or whose labels —
/// 'D1', 'Dist') differ from that ladder.
Map<String, dynamic> encodeGradeBaseRows(Map<String, GradeBaseRow> rows) => {
      for (final item in rows.entries)
        item.key: {
          'updated_at': item.value.updatedAt,
          'marks': item.value.marks,
          'remarks': item.value.remarks,
          'letter_grade': item.value.letterGrade,
        },
    };

/// Restores what [encodeGradeBaseRows] wrote, skipping rows with no version
/// (they cannot serve as a base for 409 stale-write detection).
Map<String, GradeBaseRow> decodeGradeBaseRows(Map<dynamic, dynamic> raw) {
  final rows = <String, GradeBaseRow>{};
  for (final item in raw.entries) {
    final row = item.value;
    if (row is! Map || row['updated_at'] is! String) continue;
    rows[item.key.toString()] = GradeBaseRow(
      updatedAt: row['updated_at'] as String,
      marks: gradeEntryNum(row['marks'])?.toDouble(),
      remarks: row['remarks'] as String?,
      letterGrade: authoritativeGradeLetter(row['letter_grade']),
    );
  }
  return rows;
}
