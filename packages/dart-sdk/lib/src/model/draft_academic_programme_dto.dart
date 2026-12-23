//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'draft_academic_programme_dto.g.dart';

/// DraftAcademicProgrammeDto
///
/// Properties:
/// * [organizationId]
/// * [programmeId] - The academic_programs id; omit for a new programme
/// * [departmentId]
/// * [code]
/// * [name]
/// * [programType]
/// * [durationYears] - Years, as a decimal string
/// * [totalCredits]
/// * [description]
/// * [requirements]
/// * [isOffered] - Whether the school offers the programme
/// * [effectiveFrom]
/// * [baseVersion] - Published version read (0: none)
/// * [reason]
@BuiltValue()
abstract class DraftAcademicProgrammeDto
    implements
        Built<DraftAcademicProgrammeDto, DraftAcademicProgrammeDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// The academic_programs id; omit for a new programme
  @BuiltValueField(wireName: r'programme_id')
  String? get programmeId;

  @BuiltValueField(wireName: r'department_id')
  String get departmentId;

  @BuiltValueField(wireName: r'code')
  String get code;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'program_type')
  String get programType;

  /// Years, as a decimal string
  @BuiltValueField(wireName: r'duration_years')
  String get durationYears;

  @BuiltValueField(wireName: r'total_credits')
  num get totalCredits;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'requirements')
  String? get requirements;

  /// Whether the school offers the programme
  @BuiltValueField(wireName: r'is_offered')
  bool get isOffered;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  /// Published version read (0: none)
  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  DraftAcademicProgrammeDto._();

  factory DraftAcademicProgrammeDto(
          [void updates(DraftAcademicProgrammeDtoBuilder b)]) =
      _$DraftAcademicProgrammeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DraftAcademicProgrammeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DraftAcademicProgrammeDto> get serializer =>
      _$DraftAcademicProgrammeDtoSerializer();
}

class _$DraftAcademicProgrammeDtoSerializer
    implements PrimitiveSerializer<DraftAcademicProgrammeDto> {
  @override
  final Iterable<Type> types = const [
    DraftAcademicProgrammeDto,
    _$DraftAcademicProgrammeDto
  ];

  @override
  final String wireName = r'DraftAcademicProgrammeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DraftAcademicProgrammeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    if (object.programmeId != null) {
      yield r'programme_id';
      yield serializers.serialize(
        object.programmeId,
        specifiedType: const FullType(String),
      );
    }
    yield r'department_id';
    yield serializers.serialize(
      object.departmentId,
      specifiedType: const FullType(String),
    );
    yield r'code';
    yield serializers.serialize(
      object.code,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'program_type';
    yield serializers.serialize(
      object.programType,
      specifiedType: const FullType(String),
    );
    yield r'duration_years';
    yield serializers.serialize(
      object.durationYears,
      specifiedType: const FullType(String),
    );
    yield r'total_credits';
    yield serializers.serialize(
      object.totalCredits,
      specifiedType: const FullType(num),
    );
    if (object.description != null) {
      yield r'description';
      yield serializers.serialize(
        object.description,
        specifiedType: const FullType(String),
      );
    }
    if (object.requirements != null) {
      yield r'requirements';
      yield serializers.serialize(
        object.requirements,
        specifiedType: const FullType(String),
      );
    }
    yield r'is_offered';
    yield serializers.serialize(
      object.isOffered,
      specifiedType: const FullType(bool),
    );
    yield r'effective_from';
    yield serializers.serialize(
      object.effectiveFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DraftAcademicProgrammeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required DraftAcademicProgrammeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'programme_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.programmeId = valueDes;
          break;
        case r'department_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.departmentId = valueDes;
          break;
        case r'code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.code = valueDes;
          break;
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'program_type':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.programType = valueDes;
          break;
        case r'duration_years':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.durationYears = valueDes;
          break;
        case r'total_credits':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.totalCredits = valueDes;
          break;
        case r'description':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.description = valueDes;
          break;
        case r'requirements':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.requirements = valueDes;
          break;
        case r'is_offered':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.isOffered = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'base_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.baseVersion = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DraftAcademicProgrammeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DraftAcademicProgrammeDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}
