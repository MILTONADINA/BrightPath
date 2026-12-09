//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'alumni_outcomes_initiate_wire_dto.g.dart';

/// AlumniOutcomesInitiateWireDto
///
/// Properties:
/// * [organizationId]
/// * [intentId] - One intent per wire attempt
/// * [countryCode] - ISO 3166-1 alpha-2
/// * [currency] - ISO 4217 code
/// * [accountRef] - Destination account reference
/// * [amountMinor] - Exact amount in minor units of the single currency (integer string)
/// * [authorityBasis] - Anything offered as authority; chapter or location consent is refused
@BuiltValue()
abstract class AlumniOutcomesInitiateWireDto
    implements
        Built<
          AlumniOutcomesInitiateWireDto,
          AlumniOutcomesInitiateWireDtoBuilder
        > {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// One intent per wire attempt
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// ISO 3166-1 alpha-2
  @BuiltValueField(wireName: r'country_code')
  String get countryCode;

  /// ISO 4217 code
  @BuiltValueField(wireName: r'currency')
  String get currency;

  /// Destination account reference
  @BuiltValueField(wireName: r'account_ref')
  String get accountRef;

  /// Exact amount in minor units of the single currency (integer string)
  @BuiltValueField(wireName: r'amount_minor')
  String get amountMinor;

  /// Anything offered as authority; chapter or location consent is refused
  @BuiltValueField(wireName: r'authority_basis')
  BuiltList<String>? get authorityBasis;

  AlumniOutcomesInitiateWireDto._();

  factory AlumniOutcomesInitiateWireDto([
    void updates(AlumniOutcomesInitiateWireDtoBuilder b),
  ]) = _$AlumniOutcomesInitiateWireDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AlumniOutcomesInitiateWireDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AlumniOutcomesInitiateWireDto> get serializer =>
      _$AlumniOutcomesInitiateWireDtoSerializer();
}

class _$AlumniOutcomesInitiateWireDtoSerializer
    implements PrimitiveSerializer<AlumniOutcomesInitiateWireDto> {
  @override
  final Iterable<Type> types = const [
    AlumniOutcomesInitiateWireDto,
    _$AlumniOutcomesInitiateWireDto,
  ];

  @override
  final String wireName = r'AlumniOutcomesInitiateWireDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AlumniOutcomesInitiateWireDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'country_code';
    yield serializers.serialize(
      object.countryCode,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
    yield r'account_ref';
    yield serializers.serialize(
      object.accountRef,
      specifiedType: const FullType(String),
    );
    yield r'amount_minor';
    yield serializers.serialize(
      object.amountMinor,
      specifiedType: const FullType(String),
    );
    if (object.authorityBasis != null) {
      yield r'authority_basis';
      yield serializers.serialize(
        object.authorityBasis,
        specifiedType: const FullType(BuiltList, [FullType(String)]),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AlumniOutcomesInitiateWireDto object, {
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
    required AlumniOutcomesInitiateWireDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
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
        case r'country_code':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.countryCode = valueDes;
          break;
        case r'currency':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currency = valueDes;
          break;
        case r'account_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.accountRef = valueDes;
          break;
        case r'amount_minor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.amountMinor = valueDes;
          break;
        case r'authority_basis':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.authorityBasis.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AlumniOutcomesInitiateWireDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AlumniOutcomesInitiateWireDtoBuilder();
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
