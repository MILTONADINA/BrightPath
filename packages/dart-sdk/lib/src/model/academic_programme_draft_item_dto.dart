//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_programme_draft_item_dto.g.dart';

/// AcademicProgrammeDraftItemDto
///
/// Properties:
/// * [code]
/// * [name]
/// * [programType]
/// * [durationYears]
/// * [totalCredits]
/// * [description]
/// * [requirements]
/// * [id]
/// * [organizationId]
/// * [programmeId]
/// * [departmentId]
/// * [isOffered]
/// * [effectiveFrom]
/// * [baseVersion]
/// * [reason]
/// * [draftedBy]
/// * [createdAt]
/// * [publishedVersionNo]
@BuiltValue()
abstract class AcademicProgrammeDraftItemDto
    implements
        Built<AcademicProgrammeDraftItemDto,
            AcademicProgrammeDraftItemDtoBuilder> {
  @BuiltValueField(wireName: r'code')
  String get code;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'program_type')
  String get programType;

  @BuiltValueField(wireName: r'duration_years')
  String get durationYears;

  @BuiltValueField(wireName: r'total_credits')
  num get totalCredits;

  @BuiltValueField(wireName: r'description')
  String? get description;

  @BuiltValueField(wireName: r'requirements')
  String? get requirements;

  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'programme_id')
  String get programmeId;

  @BuiltValueField(wireName: r'department_id')
  String get departmentId;

  @BuiltValueField(wireName: r'is_offered')
  bool get isOffered;

  @BuiltValueField(wireName: r'effective_from')
  DateTime get effectiveFrom;

  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'drafted_by')
  String get draftedBy;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'published_version_no')
  num? get publishedVersionNo;

  AcademicProgrammeDraftItemDto._();

  factory AcademicProgrammeDraftItemDto(
          [void updates(AcademicProgrammeDraftItemDtoBuilder b)]) =
      _$AcademicProgrammeDraftItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicProgrammeDraftItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicProgrammeDraftItemDto> get serializer =>
      _$AcademicProgrammeDraftItemDtoSerializer();
}

class _$AcademicProgrammeDraftItemDtoSerializer
    implements PrimitiveSerializer<AcademicProgrammeDraftItemDto> {
  @override
  final Iterable<Type> types = const [
    AcademicProgrammeDraftItemDto,
    _$AcademicProgrammeDraftItemDto
  ];

  @override
  final String wireName = r'AcademicProgrammeDraftItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicProgrammeDraftItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    yield r'description';
    yield object.description == null
        ? null
        : serializers.serialize(
            object.description,
            specifiedType: const FullType.nullable(String),
          );
    yield r'requirements';
    yield object.requirements == null
        ? null
        : serializers.serialize(
            object.requirements,
            specifiedType: const FullType.nullable(String),
          );
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'programme_id';
    yield serializers.serialize(
      object.programmeId,
      specifiedType: const FullType(String),
    );
    yield r'department_id';
    yield serializers.serialize(
      object.departmentId,
      specifiedType: const FullType(String),
    );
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
    yield r'drafted_by';
    yield serializers.serialize(
      object.draftedBy,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'published_version_no';
    yield object.publishedVersionNo == null
        ? null
        : serializers.serialize(
            object.publishedVersionNo,
            specifiedType: const FullType.nullable(num),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicProgrammeDraftItemDto object, {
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
    required AcademicProgrammeDraftItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.description = valueDes;
          break;
        case r'requirements':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.requirements = valueDes;
          break;
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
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
        case r'drafted_by':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.draftedBy = valueDes;
          break;
        case r'created_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.createdAt = valueDes;
          break;
        case r'published_version_no':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(num),
          ) as num?;
          if (valueDes == null) continue;
          result.publishedVersionNo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicProgrammeDraftItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicProgrammeDraftItemDtoBuilder();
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
