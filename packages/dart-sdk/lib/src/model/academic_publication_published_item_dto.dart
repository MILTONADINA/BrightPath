//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_published_item_dto.g.dart';

/// AcademicPublicationPublishedItemDto
///
/// Properties:
/// * [learnerId]
/// * [assessmentId]
/// * [gradeVersionId]
/// * [version]
/// * [value] - Exact decimal (numeric(12,4)); null when not entered
/// * [valueStatus]
/// * [maxValue] - Exact decimal (numeric(12,4))
/// * [projectionVersion]
@BuiltValue()
abstract class AcademicPublicationPublishedItemDto
    implements
        Built<
          AcademicPublicationPublishedItemDto,
          AcademicPublicationPublishedItemDtoBuilder
        > {
  @BuiltValueField(wireName: r'learner_id')
  String get learnerId;

  @BuiltValueField(wireName: r'assessment_id')
  String get assessmentId;

  @BuiltValueField(wireName: r'grade_version_id')
  String get gradeVersionId;

  @BuiltValueField(wireName: r'version')
  int get version;

  /// Exact decimal (numeric(12,4)); null when not entered
  @BuiltValueField(wireName: r'value')
  String? get value;

  @BuiltValueField(wireName: r'value_status')
  AcademicPublicationPublishedItemDtoValueStatusEnum get valueStatus;
  // enum valueStatusEnum {  NOT_ENTERED,  ENTERED,  };

  /// Exact decimal (numeric(12,4))
  @BuiltValueField(wireName: r'max_value')
  String get maxValue;

  @BuiltValueField(wireName: r'projection_version')
  int get projectionVersion;

  AcademicPublicationPublishedItemDto._();

  factory AcademicPublicationPublishedItemDto([
    void updates(AcademicPublicationPublishedItemDtoBuilder b),
  ]) = _$AcademicPublicationPublishedItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationPublishedItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationPublishedItemDto> get serializer =>
      _$AcademicPublicationPublishedItemDtoSerializer();
}

class _$AcademicPublicationPublishedItemDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationPublishedItemDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationPublishedItemDto,
    _$AcademicPublicationPublishedItemDto,
  ];

  @override
  final String wireName = r'AcademicPublicationPublishedItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationPublishedItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'learner_id';
    yield serializers.serialize(
      object.learnerId,
      specifiedType: const FullType(String),
    );
    yield r'assessment_id';
    yield serializers.serialize(
      object.assessmentId,
      specifiedType: const FullType(String),
    );
    yield r'grade_version_id';
    yield serializers.serialize(
      object.gradeVersionId,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(int),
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
        AcademicPublicationPublishedItemDtoValueStatusEnum,
      ),
    );
    yield r'max_value';
    yield serializers.serialize(
      object.maxValue,
      specifiedType: const FullType(String),
    );
    yield r'projection_version';
    yield serializers.serialize(
      object.projectionVersion,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicPublicationPublishedItemDto object, {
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
    required AcademicPublicationPublishedItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'learner_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.learnerId = valueDes;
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
        case r'grade_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.gradeVersionId = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.version = valueDes;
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
                      AcademicPublicationPublishedItemDtoValueStatusEnum,
                    ),
                  )
                  as AcademicPublicationPublishedItemDtoValueStatusEnum;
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
        case r'projection_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.projectionVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicPublicationPublishedItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationPublishedItemDtoBuilder();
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

class AcademicPublicationPublishedItemDtoValueStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NOT_ENTERED')
  static const AcademicPublicationPublishedItemDtoValueStatusEnum NOT_ENTERED =
      _$academicPublicationPublishedItemDtoValueStatusEnum_NOT_ENTERED;
  @BuiltValueEnumConst(wireName: r'ENTERED')
  static const AcademicPublicationPublishedItemDtoValueStatusEnum ENTERED =
      _$academicPublicationPublishedItemDtoValueStatusEnum_ENTERED;

  static Serializer<AcademicPublicationPublishedItemDtoValueStatusEnum>
  get serializer =>
      _$academicPublicationPublishedItemDtoValueStatusEnumSerializer;

  const AcademicPublicationPublishedItemDtoValueStatusEnum._(String name)
    : super(name);

  static BuiltSet<AcademicPublicationPublishedItemDtoValueStatusEnum>
  get values => _$academicPublicationPublishedItemDtoValueStatusEnumValues;
  static AcademicPublicationPublishedItemDtoValueStatusEnum valueOf(
    String name,
  ) => _$academicPublicationPublishedItemDtoValueStatusEnumValueOf(name);
}
