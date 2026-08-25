//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_update_message_dto.g.dart';

/// CommUpdateMessageDto
///
/// Properties:
/// * [subject] - Updated subject
/// * [body] - Updated body text
@BuiltValue()
abstract class CommUpdateMessageDto
    implements Built<CommUpdateMessageDto, CommUpdateMessageDtoBuilder> {
  /// Updated subject
  @BuiltValueField(wireName: r'subject')
  String? get subject;

  /// Updated body text
  @BuiltValueField(wireName: r'body')
  String? get body;

  CommUpdateMessageDto._();

  factory CommUpdateMessageDto([void updates(CommUpdateMessageDtoBuilder b)]) =
      _$CommUpdateMessageDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommUpdateMessageDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommUpdateMessageDto> get serializer =>
      _$CommUpdateMessageDtoSerializer();
}

class _$CommUpdateMessageDtoSerializer
    implements PrimitiveSerializer<CommUpdateMessageDto> {
  @override
  final Iterable<Type> types = const [
    CommUpdateMessageDto,
    _$CommUpdateMessageDto,
  ];

  @override
  final String wireName = r'CommUpdateMessageDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommUpdateMessageDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.subject != null) {
      yield r'subject';
      yield serializers.serialize(
        object.subject,
        specifiedType: const FullType(String),
      );
    }
    if (object.body != null) {
      yield r'body';
      yield serializers.serialize(
        object.body,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CommUpdateMessageDto object, {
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
    required CommUpdateMessageDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'subject':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subject = valueDes;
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
  CommUpdateMessageDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommUpdateMessageDtoBuilder();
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
