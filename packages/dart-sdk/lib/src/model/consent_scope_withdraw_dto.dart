//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'consent_scope_withdraw_dto.g.dart';

/// ConsentScopeWithdrawDto
///
/// Properties:
/// * [intentId] - Client intent id (replay-safe)
/// * [expectedVersion] - Version read before withdrawing
@BuiltValue()
abstract class ConsentScopeWithdrawDto
    implements Built<ConsentScopeWithdrawDto, ConsentScopeWithdrawDtoBuilder> {
  /// Client intent id (replay-safe)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Version read before withdrawing
  @BuiltValueField(wireName: r'expected_version')
  num get expectedVersion;

  ConsentScopeWithdrawDto._();

  factory ConsentScopeWithdrawDto([
    void updates(ConsentScopeWithdrawDtoBuilder b),
  ]) = _$ConsentScopeWithdrawDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ConsentScopeWithdrawDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ConsentScopeWithdrawDto> get serializer =>
      _$ConsentScopeWithdrawDtoSerializer();
}

class _$ConsentScopeWithdrawDtoSerializer
    implements PrimitiveSerializer<ConsentScopeWithdrawDto> {
  @override
  final Iterable<Type> types = const [
    ConsentScopeWithdrawDto,
    _$ConsentScopeWithdrawDto,
  ];

  @override
  final String wireName = r'ConsentScopeWithdrawDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ConsentScopeWithdrawDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'expected_version';
    yield serializers.serialize(
      object.expectedVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ConsentScopeWithdrawDto object, {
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
    required ConsentScopeWithdrawDtoBuilder result,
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
        case r'expected_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.expectedVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ConsentScopeWithdrawDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ConsentScopeWithdrawDtoBuilder();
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
