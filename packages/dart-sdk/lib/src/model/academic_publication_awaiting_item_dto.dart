//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/academic_publication_review_version_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_awaiting_item_dto.g.dart';

/// AcademicPublicationAwaitingItemDto
///
/// Properties:
/// * [assessmentName]
/// * [subjectName]
/// * [learnerName] - Name, else admission number, of the learner of this school
/// * [version]
@BuiltValue()
abstract class AcademicPublicationAwaitingItemDto
    implements
        Built<AcademicPublicationAwaitingItemDto,
            AcademicPublicationAwaitingItemDtoBuilder> {
  @BuiltValueField(wireName: r'assessment_name')
  String? get assessmentName;

  @BuiltValueField(wireName: r'subject_name')
  String? get subjectName;

  /// Name, else admission number, of the learner of this school
  @BuiltValueField(wireName: r'learner_name')
  String? get learnerName;

  @BuiltValueField(wireName: r'version')
  AcademicPublicationReviewVersionDto get version;

  AcademicPublicationAwaitingItemDto._();

  factory AcademicPublicationAwaitingItemDto(
          [void updates(AcademicPublicationAwaitingItemDtoBuilder b)]) =
      _$AcademicPublicationAwaitingItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationAwaitingItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationAwaitingItemDto> get serializer =>
      _$AcademicPublicationAwaitingItemDtoSerializer();
}

class _$AcademicPublicationAwaitingItemDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationAwaitingItemDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationAwaitingItemDto,
    _$AcademicPublicationAwaitingItemDto
  ];

  @override
  final String wireName = r'AcademicPublicationAwaitingItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationAwaitingItemDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'assessment_name';
    yield object.assessmentName == null
        ? null
        : serializers.serialize(
            object.assessmentName,
            specifiedType: const FullType.nullable(String),
          );
    yield r'subject_name';
    yield object.subjectName == null
        ? null
        : serializers.serialize(
            object.subjectName,
            specifiedType: const FullType.nullable(String),
          );
    yield r'learner_name';
    yield object.learnerName == null
        ? null
        : serializers.serialize(
            object.learnerName,
            specifiedType: const FullType.nullable(String),
          );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(AcademicPublicationReviewVersionDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicPublicationAwaitingItemDto object, {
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
    required AcademicPublicationAwaitingItemDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'assessment_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.assessmentName = valueDes;
          break;
        case r'subject_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.subjectName = valueDes;
          break;
        case r'learner_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.learnerName = valueDes;
          break;
        case r'version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(AcademicPublicationReviewVersionDto),
          ) as AcademicPublicationReviewVersionDto;
          result.version.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicPublicationAwaitingItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationAwaitingItemDtoBuilder();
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
