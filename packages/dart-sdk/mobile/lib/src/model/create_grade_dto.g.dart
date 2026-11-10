// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'create_grade_dto.dart';

// **************************************************************************
// BuiltValueGenerator
// **************************************************************************

class _$CreateGradeDto extends CreateGradeDto {
  @override
  final String tenantId;
  @override
  final String studentId;
  @override
  final String subjectId;
  @override
  final String assessmentId;
  @override
  final String classId;
  @override
  final String termId;
  @override
  final num marksObtained;
  @override
  final int maxMarks;
  @override
  final String? letterGrade;
  @override
  final int? points;
  @override
  final String? remarks;
  @override
  final DateTime? baseVersion;

  factory _$CreateGradeDto([void Function(CreateGradeDtoBuilder)? updates]) =>
      (CreateGradeDtoBuilder()..update(updates))._build();

  _$CreateGradeDto._(
      {required this.tenantId,
      required this.studentId,
      required this.subjectId,
      required this.assessmentId,
      required this.classId,
      required this.termId,
      required this.marksObtained,
      required this.maxMarks,
      this.letterGrade,
      this.points,
      this.remarks,
      this.baseVersion})
      : super._();
  @override
  CreateGradeDto rebuild(void Function(CreateGradeDtoBuilder) updates) =>
      (toBuilder()..update(updates)).build();

  @override
  CreateGradeDtoBuilder toBuilder() => CreateGradeDtoBuilder()..replace(this);

  @override
  bool operator ==(Object other) {
    if (identical(other, this)) return true;
    return other is CreateGradeDto &&
        tenantId == other.tenantId &&
        studentId == other.studentId &&
        subjectId == other.subjectId &&
        assessmentId == other.assessmentId &&
        classId == other.classId &&
        termId == other.termId &&
        marksObtained == other.marksObtained &&
        maxMarks == other.maxMarks &&
        letterGrade == other.letterGrade &&
        points == other.points &&
        remarks == other.remarks &&
        baseVersion == other.baseVersion;
  }

  @override
  int get hashCode {
    var _$hash = 0;
    _$hash = $jc(_$hash, tenantId.hashCode);
    _$hash = $jc(_$hash, studentId.hashCode);
    _$hash = $jc(_$hash, subjectId.hashCode);
    _$hash = $jc(_$hash, assessmentId.hashCode);
    _$hash = $jc(_$hash, classId.hashCode);
    _$hash = $jc(_$hash, termId.hashCode);
    _$hash = $jc(_$hash, marksObtained.hashCode);
    _$hash = $jc(_$hash, maxMarks.hashCode);
    _$hash = $jc(_$hash, letterGrade.hashCode);
    _$hash = $jc(_$hash, points.hashCode);
    _$hash = $jc(_$hash, remarks.hashCode);
    _$hash = $jc(_$hash, baseVersion.hashCode);
    _$hash = $jf(_$hash);
    return _$hash;
  }

  @override
  String toString() {
    return (newBuiltValueToStringHelper(r'CreateGradeDto')
          ..add('tenantId', tenantId)
          ..add('studentId', studentId)
          ..add('subjectId', subjectId)
          ..add('assessmentId', assessmentId)
          ..add('classId', classId)
          ..add('termId', termId)
          ..add('marksObtained', marksObtained)
          ..add('maxMarks', maxMarks)
          ..add('letterGrade', letterGrade)
          ..add('points', points)
          ..add('remarks', remarks)
          ..add('baseVersion', baseVersion))
        .toString();
  }
}

class CreateGradeDtoBuilder
    implements Builder<CreateGradeDto, CreateGradeDtoBuilder> {
  _$CreateGradeDto? _$v;

  String? _tenantId;
  String? get tenantId => _$this._tenantId;
  set tenantId(String? tenantId) => _$this._tenantId = tenantId;

  String? _studentId;
  String? get studentId => _$this._studentId;
  set studentId(String? studentId) => _$this._studentId = studentId;

  String? _subjectId;
  String? get subjectId => _$this._subjectId;
  set subjectId(String? subjectId) => _$this._subjectId = subjectId;

  String? _assessmentId;
  String? get assessmentId => _$this._assessmentId;
  set assessmentId(String? assessmentId) => _$this._assessmentId = assessmentId;

  String? _classId;
  String? get classId => _$this._classId;
  set classId(String? classId) => _$this._classId = classId;

  String? _termId;
  String? get termId => _$this._termId;
  set termId(String? termId) => _$this._termId = termId;

  num? _marksObtained;
  num? get marksObtained => _$this._marksObtained;
  set marksObtained(num? marksObtained) =>
      _$this._marksObtained = marksObtained;

  int? _maxMarks;
  int? get maxMarks => _$this._maxMarks;
  set maxMarks(int? maxMarks) => _$this._maxMarks = maxMarks;

  String? _letterGrade;
  String? get letterGrade => _$this._letterGrade;
  set letterGrade(String? letterGrade) => _$this._letterGrade = letterGrade;

  int? _points;
  int? get points => _$this._points;
  set points(int? points) => _$this._points = points;

  String? _remarks;
  String? get remarks => _$this._remarks;
  set remarks(String? remarks) => _$this._remarks = remarks;

  DateTime? _baseVersion;
  DateTime? get baseVersion => _$this._baseVersion;
  set baseVersion(DateTime? baseVersion) => _$this._baseVersion = baseVersion;

  CreateGradeDtoBuilder() {
    CreateGradeDto._defaults(this);
  }

  CreateGradeDtoBuilder get _$this {
    final $v = _$v;
    if ($v != null) {
      _tenantId = $v.tenantId;
      _studentId = $v.studentId;
      _subjectId = $v.subjectId;
      _assessmentId = $v.assessmentId;
      _classId = $v.classId;
      _termId = $v.termId;
      _marksObtained = $v.marksObtained;
      _maxMarks = $v.maxMarks;
      _letterGrade = $v.letterGrade;
      _points = $v.points;
      _remarks = $v.remarks;
      _baseVersion = $v.baseVersion;
      _$v = null;
    }
    return this;
  }

  @override
  void replace(CreateGradeDto other) {
    _$v = other as _$CreateGradeDto;
  }

  @override
  void update(void Function(CreateGradeDtoBuilder)? updates) {
    if (updates != null) updates(this);
  }

  @override
  CreateGradeDto build() => _build();

  _$CreateGradeDto _build() {
    final _$result = _$v ??
        _$CreateGradeDto._(
          tenantId: BuiltValueNullFieldError.checkNotNull(
              tenantId, r'CreateGradeDto', 'tenantId'),
          studentId: BuiltValueNullFieldError.checkNotNull(
              studentId, r'CreateGradeDto', 'studentId'),
          subjectId: BuiltValueNullFieldError.checkNotNull(
              subjectId, r'CreateGradeDto', 'subjectId'),
          assessmentId: BuiltValueNullFieldError.checkNotNull(
              assessmentId, r'CreateGradeDto', 'assessmentId'),
          classId: BuiltValueNullFieldError.checkNotNull(
              classId, r'CreateGradeDto', 'classId'),
          termId: BuiltValueNullFieldError.checkNotNull(
              termId, r'CreateGradeDto', 'termId'),
          marksObtained: BuiltValueNullFieldError.checkNotNull(
              marksObtained, r'CreateGradeDto', 'marksObtained'),
          maxMarks: BuiltValueNullFieldError.checkNotNull(
              maxMarks, r'CreateGradeDto', 'maxMarks'),
          letterGrade: letterGrade,
          points: points,
          remarks: remarks,
          baseVersion: baseVersion,
        );
    replace(_$result);
    return _$result;
  }
}

// ignore_for_file: deprecated_member_use_from_same_package,type=lint
