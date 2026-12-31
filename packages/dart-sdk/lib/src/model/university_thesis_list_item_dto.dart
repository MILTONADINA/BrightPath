//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/university_thesis_student_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_thesis_list_item_dto.g.dart';

/// UniversityThesisListItemDto
///
/// Properties:
/// * [id]
/// * [title]
/// * [status]
/// * [submissionDate]
/// * [students]
@BuiltValue()
abstract class UniversityThesisListItemDto
    implements
        Built<UniversityThesisListItemDto, UniversityThesisListItemDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'title')
  String get title;

  @BuiltValueField(wireName: r'status')
  UniversityThesisListItemDtoStatusEnum get status;
  // enum statusEnum {  submitted,  under_review,  result_issued,  };

  @BuiltValueField(wireName: r'submission_date')
  String get submissionDate;

  @BuiltValueField(wireName: r'students')
  UniversityThesisStudentDto get students;

  UniversityThesisListItemDto._();

  factory UniversityThesisListItemDto(
          [void updates(UniversityThesisListItemDtoBuilder b)]) =
      _$UniversityThesisListItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityThesisListItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityThesisListItemDto> get serializer =>
      _$UniversityThesisListItemDtoSerializer();
}

class _$UniversityThesisListItemDtoSerializer
    implements PrimitiveSerializer<UniversityThesisListItemDto> {
  @override
  final Iterable<Type> types = const [
    UniversityThesisListItemDto,
    _$UniversityThesisListItemDto
  ];

  @override
  final String wireName = r'UniversityThesisListItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityThesisListItemDto object, {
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
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(UniversityThesisListItemDtoStatusEnum),
    );
    yield r'submission_date';
    yield serializers.serialize(
      object.submissionDate,
      specifiedType: const FullType(String),
    );
    yield r'students';
    yield serializers.serialize(
      object.students,
      specifiedType: const FullType(UniversityThesisStudentDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityThesisListItemDto object, {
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
    required UniversityThesisListItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'title':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.title = valueDes;
          break;
        case r'status':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(UniversityThesisListItemDtoStatusEnum),
          ) as UniversityThesisListItemDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'submission_date':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.submissionDate = valueDes;
          break;
        case r'students':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(UniversityThesisStudentDto),
          ) as UniversityThesisStudentDto;
          result.students.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityThesisListItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityThesisListItemDtoBuilder();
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

class UniversityThesisListItemDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'submitted')
  static const UniversityThesisListItemDtoStatusEnum submitted =
      _$universityThesisListItemDtoStatusEnum_submitted;
  @BuiltValueEnumConst(wireName: r'under_review')
  static const UniversityThesisListItemDtoStatusEnum underReview =
      _$universityThesisListItemDtoStatusEnum_underReview;
  @BuiltValueEnumConst(wireName: r'result_issued')
  static const UniversityThesisListItemDtoStatusEnum resultIssued =
      _$universityThesisListItemDtoStatusEnum_resultIssued;

  static Serializer<UniversityThesisListItemDtoStatusEnum> get serializer =>
      _$universityThesisListItemDtoStatusEnumSerializer;

  const UniversityThesisListItemDtoStatusEnum._(String name) : super(name);

  static BuiltSet<UniversityThesisListItemDtoStatusEnum> get values =>
      _$universityThesisListItemDtoStatusEnumValues;
  static UniversityThesisListItemDtoStatusEnum valueOf(String name) =>
      _$universityThesisListItemDtoStatusEnumValueOf(name);
}
