//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'finance_collection_provider_callback_ack_dto.g.dart';

/// FinanceCollectionProviderCallbackAckDto
///
/// Properties:
/// * [received]
@BuiltValue()
abstract class FinanceCollectionProviderCallbackAckDto
    implements
        Built<
          FinanceCollectionProviderCallbackAckDto,
          FinanceCollectionProviderCallbackAckDtoBuilder
        > {
  @BuiltValueField(wireName: r'received')
  bool get received;

  FinanceCollectionProviderCallbackAckDto._();

  factory FinanceCollectionProviderCallbackAckDto([
    void updates(FinanceCollectionProviderCallbackAckDtoBuilder b),
  ]) = _$FinanceCollectionProviderCallbackAckDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(FinanceCollectionProviderCallbackAckDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<FinanceCollectionProviderCallbackAckDto> get serializer =>
      _$FinanceCollectionProviderCallbackAckDtoSerializer();
}

class _$FinanceCollectionProviderCallbackAckDtoSerializer
    implements PrimitiveSerializer<FinanceCollectionProviderCallbackAckDto> {
  @override
  final Iterable<Type> types = const [
    FinanceCollectionProviderCallbackAckDto,
    _$FinanceCollectionProviderCallbackAckDto,
  ];

  @override
  final String wireName = r'FinanceCollectionProviderCallbackAckDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    FinanceCollectionProviderCallbackAckDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'received';
    yield serializers.serialize(
      object.received,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    FinanceCollectionProviderCallbackAckDto object, {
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
    required FinanceCollectionProviderCallbackAckDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'received':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.received = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  FinanceCollectionProviderCallbackAckDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = FinanceCollectionProviderCallbackAckDtoBuilder();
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
