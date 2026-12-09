//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'lms_quiz_view_dto.g.dart';

/// LmsQuizViewDto
///
/// Properties:
/// * [id]
/// * [title]
/// * [assessmentCategoryVersion]
/// * [classId]
/// * [subjectId]
/// * [offeringId]
/// * [status]
/// * [rowVersion]
/// * [createdAt]
/// * [updatedAt]
@BuiltValue()
abstract class LmsQuizViewDto
    implements Built<LmsQuizViewDto, LmsQuizViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'assessment_category_version')
  String get assessmentCategoryVersion;

  @BuiltValueField(wireName: r'class_id')
  String? get classId;

  @BuiltValueField(wireName: r'subject_id')
  String? get subjectId;

  @BuiltValueField(wireName: r'offering_id')
  String? get offeringId;

  @BuiltValueField(wireName: r'status')
  LmsQuizViewDtoStatusEnum get status;
  // enum statusEnum {  DRAFT,  PUBLISHED,  ARCHIVED,  };

  @BuiltValueField(wireName: r'row_version')
  int get rowVersion;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  LmsQuizViewDto._();

  factory LmsQuizViewDto([void updates(LmsQuizViewDtoBuilder b)]) =
      _$LmsQuizViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LmsQuizViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LmsQuizViewDto> get serializer =>
      _$LmsQuizViewDtoSerializer();
}

class _$LmsQuizViewDtoSerializer
    implements PrimitiveSerializer<LmsQuizViewDto> {
  @override
  final Iterable<Type> types = const [LmsQuizViewDto, _$LmsQuizViewDto];

  @override
  final String wireName = r'LmsQuizViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LmsQuizViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'title';
    yield serializers.serialize(
      object.title,
      specifiedType: const FullType(String),
    );
    yield r'assessment_category_version';
    yield serializers.serialize(
      object.assessmentCategoryVersion,
      specifiedType: const FullType(String),
    );
    yield r'class_id';
    yield object.classId == null
        ? null
        : serializers.serialize(
            object.classId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'subject_id';
    yield object.subjectId == null
        ? null
        : serializers.serialize(
            object.subjectId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'offering_id';
    yield object.offeringId == null
        ? null
        : serializers.serialize(
            object.offeringId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(LmsQuizViewDtoStatusEnum),
    );
    yield r'row_version';
    yield serializers.serialize(
      object.rowVersion,
      specifiedType: const FullType(int),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LmsQuizViewDto object, {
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
    required LmsQuizViewDtoBuilder result,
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
        case r'title':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.title = valueDes;
          break;
        case r'assessment_category_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assessmentCategoryVersion = valueDes;
          break;
        case r'class_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.classId = valueDes;
          break;
        case r'subject_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.subjectId = valueDes;
          break;
        case r'offering_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.offeringId = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(LmsQuizViewDtoStatusEnum),
                  )
                  as LmsQuizViewDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'row_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(int))
                  as int;
          result.rowVersion = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.updatedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LmsQuizViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LmsQuizViewDtoBuilder();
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

class LmsQuizViewDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DRAFT')
  static const LmsQuizViewDtoStatusEnum DRAFT =
      _$lmsQuizViewDtoStatusEnum_DRAFT;
  @BuiltValueEnumConst(wireName: r'PUBLISHED')
  static const LmsQuizViewDtoStatusEnum PUBLISHED =
      _$lmsQuizViewDtoStatusEnum_PUBLISHED;
  @BuiltValueEnumConst(wireName: r'ARCHIVED')
  static const LmsQuizViewDtoStatusEnum ARCHIVED =
      _$lmsQuizViewDtoStatusEnum_ARCHIVED;

  static Serializer<LmsQuizViewDtoStatusEnum> get serializer =>
      _$lmsQuizViewDtoStatusEnumSerializer;

  const LmsQuizViewDtoStatusEnum._(String name) : super(name);

  static BuiltSet<LmsQuizViewDtoStatusEnum> get values =>
      _$lmsQuizViewDtoStatusEnumValues;
  static LmsQuizViewDtoStatusEnum valueOf(String name) =>
      _$lmsQuizViewDtoStatusEnumValueOf(name);
}
