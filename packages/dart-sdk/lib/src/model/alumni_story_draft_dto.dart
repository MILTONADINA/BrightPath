//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_story_draft_dto.g.dart';

/// AlumniStoryDraftDto
///
/// Properties:
/// * [intentId]
/// * [subjectAlumniId]
/// * [headline]
/// * [body]
@BuiltValue()
abstract class AlumniStoryDraftDto
    implements Built<AlumniStoryDraftDto, AlumniStoryDraftDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'subject_alumni_id')
  String get subjectAlumniId;

  @BuiltValueField(wireName: r'headline')
  String get headline;

  @BuiltValueField(wireName: r'body')
  String get body;

  AlumniStoryDraftDto._();

  factory AlumniStoryDraftDto([void updates(AlumniStoryDraftDtoBuilder b)]) =
      _$AlumniStoryDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniStoryDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniStoryDraftDto> get serializer =>
      _$AlumniStoryDraftDtoSerializer();
}

class _$AlumniStoryDraftDtoSerializer
    implements PrimitiveSerializer<AlumniStoryDraftDto> {
  @override
  final Iterable<Type> types = const [
    AlumniStoryDraftDto,
    _$AlumniStoryDraftDto,
  ];

  @override
  final String wireName = r'AlumniStoryDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniStoryDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'subject_alumni_id';
    yield serializers.serialize(
      object.subjectAlumniId,
      specifiedType: const FullType(String),
    );
    yield r'headline';
    yield serializers.serialize(
      object.headline,
      specifiedType: const FullType(String),
    );
    yield r'body';
    yield serializers.serialize(
      object.body,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniStoryDraftDto object, {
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
    required AlumniStoryDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'subject_alumni_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subjectAlumniId = valueDes;
          break;
        case r'headline':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.headline = valueDes;
          break;
        case r'body':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.body = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniStoryDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniStoryDraftDtoBuilder();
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
