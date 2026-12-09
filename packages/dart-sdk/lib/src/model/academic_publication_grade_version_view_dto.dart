//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_grade_version_view_dto.g.dart';

/// AcademicPublicationGradeVersionViewDto
///
/// Properties:
/// * [id]
/// * [assessmentId]
/// * [learnerId]
/// * [version]
/// * [state]
/// * [source_]
/// * [value]
/// * [valueStatus]
/// * [maxValue]
/// * [baseVersion]
/// * [supersedesVersionId]
/// * [correctionOfVersionId]
/// * [appealId]
/// * [reason]
/// * [actedBy]
/// * [actedAt]
@BuiltValue()
abstract class AcademicPublicationGradeVersionViewDto
    implements
        Built<
          AcademicPublicationGradeVersionViewDto,
          AcademicPublicationGradeVersionViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'assessment_id')
  String get assessmentId;

  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'source')
  String get source_;

  @BuiltValueField(wireName: r'value')
  String? get value;

  @BuiltValueField(wireName: r'value_status')
  AcademicPublicationGradeVersionViewDtoValueStatusEnum get valueStatus;
  // enum valueStatusEnum {  NOT_ENTERED,  ENTERED,  };

  @BuiltValueField(wireName: r'max_value')
  String get maxValue;

  @BuiltValueField(wireName: r'base_version')
  num? get baseVersion;

  @BuiltValueField(wireName: r'supersedes_version_id')
  String? get supersedesVersionId;

  @BuiltValueField(wireName: r'correction_of_version_id')
  String? get correctionOfVersionId;

  @BuiltValueField(wireName: r'appeal_id')
  String? get appealId;

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  @BuiltValueField(wireName: r'acted_by')
  String get actedBy;

  @BuiltValueField(wireName: r'acted_at')
  DateTime get actedAt;

  AcademicPublicationGradeVersionViewDto._();

  factory AcademicPublicationGradeVersionViewDto([
    void updates(AcademicPublicationGradeVersionViewDtoBuilder b),
  ]) = _$AcademicPublicationGradeVersionViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationGradeVersionViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationGradeVersionViewDto> get serializer =>
      _$AcademicPublicationGradeVersionViewDtoSerializer();
}

class _$AcademicPublicationGradeVersionViewDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationGradeVersionViewDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationGradeVersionViewDto,
    _$AcademicPublicationGradeVersionViewDto,
  ];

  @override
  final String wireName = r'AcademicPublicationGradeVersionViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationGradeVersionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'assessment_id';
    yield serializers.serialize(
      object.assessmentId,
      specifiedType: const FullType(String),
    );
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
    yield r'source';
    yield serializers.serialize(
      object.source_,
      specifiedType: const FullType(String),
    );
    yield r'value';
    yield object.value == null
        ? null
        : serializers.serialize(
            object.value,
            specifiedType: const FullType.nullable(String),
          );
    yield r'value_status';
    yield serializers.serialize(
      object.valueStatus,
      specifiedType: const FullType(
        AcademicPublicationGradeVersionViewDtoValueStatusEnum,
      ),
    );
    yield r'max_value';
    yield serializers.serialize(
      object.maxValue,
      specifiedType: const FullType(String),
    );
    yield r'base_version';
    yield object.baseVersion == null
        ? null
        : serializers.serialize(
            object.baseVersion,
            specifiedType: const FullType.nullable(num),
          );
    yield r'supersedes_version_id';
    yield object.supersedesVersionId == null
        ? null
        : serializers.serialize(
            object.supersedesVersionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'correction_of_version_id';
    yield object.correctionOfVersionId == null
        ? null
        : serializers.serialize(
            object.correctionOfVersionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'appeal_id';
    yield object.appealId == null
        ? null
        : serializers.serialize(
            object.appealId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'reason';
    yield object.reason == null
        ? null
        : serializers.serialize(
            object.reason,
            specifiedType: const FullType.nullable(String),
          );
    yield r'acted_by';
    yield serializers.serialize(
      object.actedBy,
      specifiedType: const FullType(String),
    );
    yield r'acted_at';
    yield serializers.serialize(
      object.actedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicPublicationGradeVersionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required AcademicPublicationGradeVersionViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'assessment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assessmentId = valueDes;
          break;
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.state = valueDes;
          break;
        case r'source':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.source_ = valueDes;
          break;
        case r'value':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.value = valueDes;
          break;
        case r'value_status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AcademicPublicationGradeVersionViewDtoValueStatusEnum,
                    ),
                  )
                  as AcademicPublicationGradeVersionViewDtoValueStatusEnum;
          result.valueStatus = valueDes;
          break;
        case r'max_value':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.maxValue = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.baseVersion = valueDes;
          break;
        case r'supersedes_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.supersedesVersionId = valueDes;
          break;
        case r'correction_of_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.correctionOfVersionId = valueDes;
          break;
        case r'appeal_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.appealId = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reason = valueDes;
          break;
        case r'acted_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.actedBy = valueDes;
          break;
        case r'acted_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.actedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicPublicationGradeVersionViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationGradeVersionViewDtoBuilder();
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

class AcademicPublicationGradeVersionViewDtoValueStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NOT_ENTERED')
  static const AcademicPublicationGradeVersionViewDtoValueStatusEnum
  NOT_ENTERED =
      _$academicPublicationGradeVersionViewDtoValueStatusEnum_NOT_ENTERED;
  @BuiltValueEnumConst(wireName: r'ENTERED')
  static const AcademicPublicationGradeVersionViewDtoValueStatusEnum ENTERED =
      _$academicPublicationGradeVersionViewDtoValueStatusEnum_ENTERED;

  static Serializer<AcademicPublicationGradeVersionViewDtoValueStatusEnum>
  get serializer =>
      _$academicPublicationGradeVersionViewDtoValueStatusEnumSerializer;

  const AcademicPublicationGradeVersionViewDtoValueStatusEnum._(String name)
    : super(name);

  static BuiltSet<AcademicPublicationGradeVersionViewDtoValueStatusEnum>
  get values => _$academicPublicationGradeVersionViewDtoValueStatusEnumValues;
  static AcademicPublicationGradeVersionViewDtoValueStatusEnum valueOf(
    String name,
  ) => _$academicPublicationGradeVersionViewDtoValueStatusEnumValueOf(name);
}
