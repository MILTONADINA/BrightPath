//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'reopen_register_dto.g.dart';

/// ReopenRegisterDto
///
/// Properties:
/// * [intentId] - Client intent; a replay never reopens a second time
/// * [reason]
@BuiltValue()
abstract class ReopenRegisterDto
    implements Built<ReopenRegisterDto, ReopenRegisterDtoBuilder> {
  /// Client intent; a replay never reopens a second time
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  ReopenRegisterDto._();

  factory ReopenRegisterDto([void updates(ReopenRegisterDtoBuilder b)]) =
      _$ReopenRegisterDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ReopenRegisterDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ReopenRegisterDto> get serializer =>
      _$ReopenRegisterDtoSerializer();
}

class _$ReopenRegisterDtoSerializer
    implements PrimitiveSerializer<ReopenRegisterDto> {
  @override
  final Iterable<Type> types = const [ReopenRegisterDto, _$ReopenRegisterDto];

  @override
  final String wireName = r'ReopenRegisterDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ReopenRegisterDto object, {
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
    ReopenRegisterDto object, {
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
    required ReopenRegisterDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
  ReopenRegisterDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ReopenRegisterDtoBuilder();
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
