//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_draft_assessment_dto.g.dart';

/// AcademicPublicationDraftAssessmentDto
///
/// Properties:
/// * [id]
/// * [name]
/// * [subjectName]
/// * [className]
/// * [maxValue]
@BuiltValue()
abstract class AcademicPublicationDraftAssessmentDto
    implements
        Built<AcademicPublicationDraftAssessmentDto,
            AcademicPublicationDraftAssessmentDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'name')
  String get name;

  @BuiltValueField(wireName: r'subject_name')
  String get subjectName;

  @BuiltValueField(wireName: r'class_name')
  String get className;

  @BuiltValueField(wireName: r'max_value')
  String? get maxValue;

  AcademicPublicationDraftAssessmentDto._();

  factory AcademicPublicationDraftAssessmentDto(
          [void updates(AcademicPublicationDraftAssessmentDtoBuilder b)]) =
      _$AcademicPublicationDraftAssessmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationDraftAssessmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationDraftAssessmentDto> get serializer =>
      _$AcademicPublicationDraftAssessmentDtoSerializer();
}

class _$AcademicPublicationDraftAssessmentDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationDraftAssessmentDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationDraftAssessmentDto,
    _$AcademicPublicationDraftAssessmentDto
  ];

  @override
  final String wireName = r'AcademicPublicationDraftAssessmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationDraftAssessmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'subject_name';
    yield serializers.serialize(
      object.subjectName,
      specifiedType: const FullType(String),
    );
    yield r'class_name';
    yield serializers.serialize(
      object.className,
      specifiedType: const FullType(String),
    );
    yield r'max_value';
    yield object.maxValue == null
        ? null
        : serializers.serialize(
            object.maxValue,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicPublicationDraftAssessmentDto object, {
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
    required AcademicPublicationDraftAssessmentDtoBuilder result,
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
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'subject_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.subjectName = valueDes;
          break;
        case r'class_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.className = valueDes;
          break;
        case r'max_value':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.maxValue = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicPublicationDraftAssessmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationDraftAssessmentDtoBuilder();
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
