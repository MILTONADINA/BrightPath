//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/academic_publication_review_version_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_intent_versions_dto.g.dart';

/// AcademicPublicationIntentVersionsDto
///
/// Properties:
/// * [assessmentId]
/// * [versions]
@BuiltValue()
abstract class AcademicPublicationIntentVersionsDto
    implements
        Built<
          AcademicPublicationIntentVersionsDto,
          AcademicPublicationIntentVersionsDtoBuilder
        > {
  @BuiltValueField(wireName: r'assessment_id')
  String get assessmentId;

  @BuiltValueField(wireName: r'versions')
  BuiltList<AcademicPublicationReviewVersionDto> get versions;

  AcademicPublicationIntentVersionsDto._();

  factory AcademicPublicationIntentVersionsDto([
    void updates(AcademicPublicationIntentVersionsDtoBuilder b),
  ]) = _$AcademicPublicationIntentVersionsDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationIntentVersionsDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationIntentVersionsDto> get serializer =>
      _$AcademicPublicationIntentVersionsDtoSerializer();
}

class _$AcademicPublicationIntentVersionsDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationIntentVersionsDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationIntentVersionsDto,
    _$AcademicPublicationIntentVersionsDto,
  ];

  @override
  final String wireName = r'AcademicPublicationIntentVersionsDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationIntentVersionsDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'assessment_id';
    yield serializers.serialize(
      object.assessmentId,
      specifiedType: const FullType(String),
    );
    yield r'versions';
    yield serializers.serialize(
      object.versions,
      specifiedType: const FullType(BuiltList, [
        FullType(AcademicPublicationReviewVersionDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicPublicationIntentVersionsDto object, {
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
    required AcademicPublicationIntentVersionsDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'assessment_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.assessmentId = valueDes;
          break;
        case r'versions':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AcademicPublicationReviewVersionDto),
                    ]),
                  )
                  as BuiltList<AcademicPublicationReviewVersionDto>;
          result.versions.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicPublicationIntentVersionsDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationIntentVersionsDtoBuilder();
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
