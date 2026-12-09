//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'identity_payer_item_refusal_dto.g.dart';

/// IdentityPayerItemRefusalDto
///
/// Properties:
/// * [invoiceId]
/// * [reason]
@BuiltValue()
abstract class IdentityPayerItemRefusalDto
    implements
        Built<IdentityPayerItemRefusalDto, IdentityPayerItemRefusalDtoBuilder> {
  @BuiltValueField(wireName: r'invoice_id')
  String get invoiceId;

  @BuiltValueField(wireName: r'reason')
  IdentityPayerItemRefusalDtoReasonEnum get reason;
  // enum reasonEnum {  currency_missing,  duplicate_payer_linkage,  enrolment_stale,  not_delegated,  };

  IdentityPayerItemRefusalDto._();

  factory IdentityPayerItemRefusalDto([
    void updates(IdentityPayerItemRefusalDtoBuilder b),
  ]) = _$IdentityPayerItemRefusalDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IdentityPayerItemRefusalDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IdentityPayerItemRefusalDto> get serializer =>
      _$IdentityPayerItemRefusalDtoSerializer();
}

class _$IdentityPayerItemRefusalDtoSerializer
    implements PrimitiveSerializer<IdentityPayerItemRefusalDto> {
  @override
  final Iterable<Type> types = const [
    IdentityPayerItemRefusalDto,
    _$IdentityPayerItemRefusalDto,
  ];

  @override
  final String wireName = r'IdentityPayerItemRefusalDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IdentityPayerItemRefusalDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'invoice_id';
    yield serializers.serialize(
      object.invoiceId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(IdentityPayerItemRefusalDtoReasonEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IdentityPayerItemRefusalDto object, {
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
    required IdentityPayerItemRefusalDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'invoice_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.invoiceId = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      IdentityPayerItemRefusalDtoReasonEnum,
                    ),
                  )
                  as IdentityPayerItemRefusalDtoReasonEnum;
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
  IdentityPayerItemRefusalDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IdentityPayerItemRefusalDtoBuilder();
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

class IdentityPayerItemRefusalDtoReasonEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'currency_missing')
  static const IdentityPayerItemRefusalDtoReasonEnum currencyMissing =
      _$identityPayerItemRefusalDtoReasonEnum_currencyMissing;
  @BuiltValueEnumConst(wireName: r'duplicate_payer_linkage')
  static const IdentityPayerItemRefusalDtoReasonEnum duplicatePayerLinkage =
      _$identityPayerItemRefusalDtoReasonEnum_duplicatePayerLinkage;
  @BuiltValueEnumConst(wireName: r'enrolment_stale')
  static const IdentityPayerItemRefusalDtoReasonEnum enrolmentStale =
      _$identityPayerItemRefusalDtoReasonEnum_enrolmentStale;
  @BuiltValueEnumConst(wireName: r'not_delegated')
  static const IdentityPayerItemRefusalDtoReasonEnum notDelegated =
      _$identityPayerItemRefusalDtoReasonEnum_notDelegated;

  static Serializer<IdentityPayerItemRefusalDtoReasonEnum> get serializer =>
      _$identityPayerItemRefusalDtoReasonEnumSerializer;

  const IdentityPayerItemRefusalDtoReasonEnum._(String name) : super(name);

  static BuiltSet<IdentityPayerItemRefusalDtoReasonEnum> get values =>
      _$identityPayerItemRefusalDtoReasonEnumValues;
  static IdentityPayerItemRefusalDtoReasonEnum valueOf(String name) =>
      _$identityPayerItemRefusalDtoReasonEnumValueOf(name);
}
