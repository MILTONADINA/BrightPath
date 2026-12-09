//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_review_record_dto.g.dart';

/// AcademicPublicationReviewRecordDto
///
/// Properties:
/// * [id]
/// * [kind]
/// * [outcome]
/// * [reviewerId]
/// * [reviewerName]
/// * [note]
/// * [conflictDeclared]
/// * [baseVersion]
/// * [resultVersionId]
/// * [decidedAt]
@BuiltValue()
abstract class AcademicPublicationReviewRecordDto
    implements
        Built<
          AcademicPublicationReviewRecordDto,
          AcademicPublicationReviewRecordDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'kind')
  AcademicPublicationReviewRecordDtoKindEnum get kind;
  // enum kindEnum {  MODERATION,  APPROVAL,  };

  @BuiltValueField(wireName: r'outcome')
  String get outcome;

  @BuiltValueField(wireName: r'reviewer_id')
  String get reviewerId;

  @BuiltValueField(wireName: r'reviewer_name')
  String? get reviewerName;

  @BuiltValueField(wireName: r'note')
  String? get note;

  @BuiltValueField(wireName: r'conflict_declared')
  bool get conflictDeclared;

  @BuiltValueField(wireName: r'base_version')
  num get baseVersion;

  @BuiltValueField(wireName: r'result_version_id')
  String? get resultVersionId;

  @BuiltValueField(wireName: r'decided_at')
  DateTime get decidedAt;

  AcademicPublicationReviewRecordDto._();

  factory AcademicPublicationReviewRecordDto([
    void updates(AcademicPublicationReviewRecordDtoBuilder b),
  ]) = _$AcademicPublicationReviewRecordDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationReviewRecordDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationReviewRecordDto> get serializer =>
      _$AcademicPublicationReviewRecordDtoSerializer();
}

class _$AcademicPublicationReviewRecordDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationReviewRecordDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationReviewRecordDto,
    _$AcademicPublicationReviewRecordDto,
  ];

  @override
  final String wireName = r'AcademicPublicationReviewRecordDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationReviewRecordDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(AcademicPublicationReviewRecordDtoKindEnum),
    );
    yield r'outcome';
    yield serializers.serialize(
      object.outcome,
      specifiedType: const FullType(String),
    );
    yield r'reviewer_id';
    yield serializers.serialize(
      object.reviewerId,
      specifiedType: const FullType(String),
    );
    yield r'reviewer_name';
    yield object.reviewerName == null
        ? null
        : serializers.serialize(
            object.reviewerName,
            specifiedType: const FullType.nullable(String),
          );
    yield r'note';
    yield object.note == null
        ? null
        : serializers.serialize(
            object.note,
            specifiedType: const FullType.nullable(String),
          );
    yield r'conflict_declared';
    yield serializers.serialize(
      object.conflictDeclared,
      specifiedType: const FullType(bool),
    );
    yield r'base_version';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    yield r'result_version_id';
    yield object.resultVersionId == null
        ? null
        : serializers.serialize(
            object.resultVersionId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'decided_at';
    yield serializers.serialize(
      object.decidedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicPublicationReviewRecordDto object, {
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
    required AcademicPublicationReviewRecordDtoBuilder result,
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
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AcademicPublicationReviewRecordDtoKindEnum,
                    ),
                  )
                  as AcademicPublicationReviewRecordDtoKindEnum;
          result.kind = valueDes;
          break;
        case r'outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.outcome = valueDes;
          break;
        case r'reviewer_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reviewerId = valueDes;
          break;
        case r'reviewer_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.reviewerName = valueDes;
          break;
        case r'note':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.note = valueDes;
          break;
        case r'conflict_declared':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.conflictDeclared = valueDes;
          break;
        case r'base_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'result_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.resultVersionId = valueDes;
          break;
        case r'decided_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.decidedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicPublicationReviewRecordDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationReviewRecordDtoBuilder();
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

class AcademicPublicationReviewRecordDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'MODERATION')
  static const AcademicPublicationReviewRecordDtoKindEnum MODERATION =
      _$academicPublicationReviewRecordDtoKindEnum_MODERATION;
  @BuiltValueEnumConst(wireName: r'APPROVAL')
  static const AcademicPublicationReviewRecordDtoKindEnum APPROVAL =
      _$academicPublicationReviewRecordDtoKindEnum_APPROVAL;

  static Serializer<AcademicPublicationReviewRecordDtoKindEnum>
  get serializer => _$academicPublicationReviewRecordDtoKindEnumSerializer;

  const AcademicPublicationReviewRecordDtoKindEnum._(String name) : super(name);

  static BuiltSet<AcademicPublicationReviewRecordDtoKindEnum> get values =>
      _$academicPublicationReviewRecordDtoKindEnumValues;
  static AcademicPublicationReviewRecordDtoKindEnum valueOf(String name) =>
      _$academicPublicationReviewRecordDtoKindEnumValueOf(name);
}
