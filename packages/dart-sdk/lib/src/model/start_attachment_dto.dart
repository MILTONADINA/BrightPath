//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'start_attachment_dto.g.dart';

/// StartAttachmentDto
///
/// Properties:
/// * [intentId] - Client intent identity; a retry with the same value returns the stored start
@BuiltValue()
abstract class StartAttachmentDto
    implements Built<StartAttachmentDto, StartAttachmentDtoBuilder> {
  /// Client intent identity; a retry with the same value returns the stored start
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  StartAttachmentDto._();

  factory StartAttachmentDto([void updates(StartAttachmentDtoBuilder b)]) =
      _$StartAttachmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StartAttachmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StartAttachmentDto> get serializer =>
      _$StartAttachmentDtoSerializer();
}

class _$StartAttachmentDtoSerializer
    implements PrimitiveSerializer<StartAttachmentDto> {
  @override
  final Iterable<Type> types = const [StartAttachmentDto, _$StartAttachmentDto];

  @override
  final String wireName = r'StartAttachmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StartAttachmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StartAttachmentDto object, {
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
    required StartAttachmentDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StartAttachmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StartAttachmentDtoBuilder();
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
