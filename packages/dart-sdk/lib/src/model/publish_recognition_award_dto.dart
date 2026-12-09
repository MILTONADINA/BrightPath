//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'publish_recognition_award_dto.g.dart';

/// PublishRecognitionAwardDto
///
/// Properties:
/// * [intentId]
/// * [definitionId]
/// * [studentRef]
@BuiltValue()
abstract class PublishRecognitionAwardDto
    implements
        Built<PublishRecognitionAwardDto, PublishRecognitionAwardDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'definitionId')
  String get definitionId;

  @BuiltValueField(wireName: r'studentRef')
  String get studentRef;

  PublishRecognitionAwardDto._();

  factory PublishRecognitionAwardDto([
    void updates(PublishRecognitionAwardDtoBuilder b),
  ]) = _$PublishRecognitionAwardDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishRecognitionAwardDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishRecognitionAwardDto> get serializer =>
      _$PublishRecognitionAwardDtoSerializer();
}

class _$PublishRecognitionAwardDtoSerializer
    implements PrimitiveSerializer<PublishRecognitionAwardDto> {
  @override
  final Iterable<Type> types = const [
    PublishRecognitionAwardDto,
    _$PublishRecognitionAwardDto,
  ];

  @override
  final String wireName = r'PublishRecognitionAwardDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishRecognitionAwardDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'definitionId';
    yield serializers.serialize(
      object.definitionId,
      specifiedType: const FullType(String),
    );
    yield r'studentRef';
    yield serializers.serialize(
      object.studentRef,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PublishRecognitionAwardDto object, {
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
    required PublishRecognitionAwardDtoBuilder result,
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
        case r'definitionId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.definitionId = valueDes;
          break;
        case r'studentRef':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentRef = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PublishRecognitionAwardDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishRecognitionAwardDtoBuilder();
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
