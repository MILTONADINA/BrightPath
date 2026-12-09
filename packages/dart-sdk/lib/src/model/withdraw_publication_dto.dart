//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'withdraw_publication_dto.g.dart';

/// WithdrawPublicationDto
///
/// Properties:
/// * [reason]
/// * [intentId]
@BuiltValue()
abstract class WithdrawPublicationDto
    implements Built<WithdrawPublicationDto, WithdrawPublicationDtoBuilder> {
  @BuiltValueField(wireName: r'reason')
  String get reason;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  WithdrawPublicationDto._();

  factory WithdrawPublicationDto([
    void updates(WithdrawPublicationDtoBuilder b),
  ]) = _$WithdrawPublicationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WithdrawPublicationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WithdrawPublicationDto> get serializer =>
      _$WithdrawPublicationDtoSerializer();
}

class _$WithdrawPublicationDtoSerializer
    implements PrimitiveSerializer<WithdrawPublicationDto> {
  @override
  final Iterable<Type> types = const [
    WithdrawPublicationDto,
    _$WithdrawPublicationDto,
  ];

  @override
  final String wireName = r'WithdrawPublicationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WithdrawPublicationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WithdrawPublicationDto object, {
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
    required WithdrawPublicationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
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
  WithdrawPublicationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WithdrawPublicationDtoBuilder();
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
