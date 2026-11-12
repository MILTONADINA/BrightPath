//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'complete_attachment_dto.g.dart';

/// CompleteAttachmentDto
///
/// Properties:
/// * [evaluationScore] - Final evaluation score (0-100)
@BuiltValue()
abstract class CompleteAttachmentDto
    implements Built<CompleteAttachmentDto, CompleteAttachmentDtoBuilder> {
  /// Final evaluation score (0-100)
  @BuiltValueField(wireName: r'evaluationScore')
  num get evaluationScore;

  CompleteAttachmentDto._();

  factory CompleteAttachmentDto([
    void updates(CompleteAttachmentDtoBuilder b),
  ]) = _$CompleteAttachmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CompleteAttachmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CompleteAttachmentDto> get serializer =>
      _$CompleteAttachmentDtoSerializer();
}

class _$CompleteAttachmentDtoSerializer
    implements PrimitiveSerializer<CompleteAttachmentDto> {
  @override
  final Iterable<Type> types = const [
    CompleteAttachmentDto,
    _$CompleteAttachmentDto,
  ];

  @override
  final String wireName = r'CompleteAttachmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CompleteAttachmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'evaluationScore';
    yield serializers.serialize(
      object.evaluationScore,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CompleteAttachmentDto object, {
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
    required CompleteAttachmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'evaluationScore':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.evaluationScore = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CompleteAttachmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CompleteAttachmentDtoBuilder();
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
