//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'correct_recognition_award_dto.g.dart';

/// CorrectRecognitionAwardDto
///
/// Properties:
/// * [intentId]
/// * [reason]
@BuiltValue()
abstract class CorrectRecognitionAwardDto
    implements
        Built<CorrectRecognitionAwardDto, CorrectRecognitionAwardDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  CorrectRecognitionAwardDto._();

  factory CorrectRecognitionAwardDto([
    void updates(CorrectRecognitionAwardDtoBuilder b),
  ]) = _$CorrectRecognitionAwardDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CorrectRecognitionAwardDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CorrectRecognitionAwardDto> get serializer =>
      _$CorrectRecognitionAwardDtoSerializer();
}

class _$CorrectRecognitionAwardDtoSerializer
    implements PrimitiveSerializer<CorrectRecognitionAwardDto> {
  @override
  final Iterable<Type> types = const [
    CorrectRecognitionAwardDto,
    _$CorrectRecognitionAwardDto,
  ];

  @override
  final String wireName = r'CorrectRecognitionAwardDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CorrectRecognitionAwardDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CorrectRecognitionAwardDto object, {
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
    required CorrectRecognitionAwardDtoBuilder result,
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
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CorrectRecognitionAwardDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CorrectRecognitionAwardDtoBuilder();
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
