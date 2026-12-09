//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'saas_lifecycle_currency_consequence_dto.g.dart';

/// SaasLifecycleCurrencyConsequenceDto
///
/// Properties:
/// * [currency]
/// * [settled]
/// * [outstanding]
/// * [refunded]
/// * [forgiven]
@BuiltValue()
abstract class SaasLifecycleCurrencyConsequenceDto
    implements
        Built<
          SaasLifecycleCurrencyConsequenceDto,
          SaasLifecycleCurrencyConsequenceDtoBuilder
        > {
  @BuiltValueField(wireName: r'currency')
  String get currency;

  @BuiltValueField(wireName: r'settled')
  String get settled;

  @BuiltValueField(wireName: r'outstanding')
  String get outstanding;

  @BuiltValueField(wireName: r'refunded')
  String get refunded;

  @BuiltValueField(wireName: r'forgiven')
  String get forgiven;

  SaasLifecycleCurrencyConsequenceDto._();

  factory SaasLifecycleCurrencyConsequenceDto([
    void updates(SaasLifecycleCurrencyConsequenceDtoBuilder b),
  ]) = _$SaasLifecycleCurrencyConsequenceDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SaasLifecycleCurrencyConsequenceDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaasLifecycleCurrencyConsequenceDto> get serializer =>
      _$SaasLifecycleCurrencyConsequenceDtoSerializer();
}

class _$SaasLifecycleCurrencyConsequenceDtoSerializer
    implements PrimitiveSerializer<SaasLifecycleCurrencyConsequenceDto> {
  @override
  final Iterable<Type> types = const [
    SaasLifecycleCurrencyConsequenceDto,
    _$SaasLifecycleCurrencyConsequenceDto,
  ];

  @override
  final String wireName = r'SaasLifecycleCurrencyConsequenceDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaasLifecycleCurrencyConsequenceDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'settled';
    yield serializers.serialize(
      object.settled,
      specifiedType: const FullType(String),
    );
    yield r'outstanding';
    yield serializers.serialize(
      object.outstanding,
      specifiedType: const FullType(String),
    );
    yield r'refunded';
    yield serializers.serialize(
      object.refunded,
      specifiedType: const FullType(String),
    );
    yield r'forgiven';
    yield serializers.serialize(
      object.forgiven,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SaasLifecycleCurrencyConsequenceDto object, {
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
    required SaasLifecycleCurrencyConsequenceDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'settled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.settled = valueDes;
          break;
        case r'outstanding':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.outstanding = valueDes;
          break;
        case r'refunded':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.refunded = valueDes;
          break;
        case r'forgiven':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.forgiven = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SaasLifecycleCurrencyConsequenceDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SaasLifecycleCurrencyConsequenceDtoBuilder();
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
