//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'school_offer_draft_dto.g.dart';

/// SchoolOfferDraftDto
///
/// Properties:
/// * [validFrom]
/// * [validTo]
/// * [entitlementEndsAt]
/// * [taxCode]
/// * [taxRate] - Decimal rate text below one, e.g. 0.0000
/// * [entitlements]
/// * [termsRef]
/// * [intentId] - Idempotency key; applied once
@BuiltValue()
abstract class SchoolOfferDraftDto
    implements Built<SchoolOfferDraftDto, SchoolOfferDraftDtoBuilder> {
  @BuiltValueField(wireName: r'valid_from')
  DateTime get validFrom;

  @BuiltValueField(wireName: r'valid_to')
  DateTime get validTo;

  @BuiltValueField(wireName: r'entitlement_ends_at')
  DateTime get entitlementEndsAt;

  @BuiltValueField(wireName: r'tax_code')
  String get taxCode;

  /// Decimal rate text below one, e.g. 0.0000
  @BuiltValueField(wireName: r'tax_rate')
  String get taxRate;

  @BuiltValueField(wireName: r'entitlements')
  JsonObject get entitlements;

  @BuiltValueField(wireName: r'terms_ref')
  String get termsRef;

  /// Idempotency key; applied once
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  SchoolOfferDraftDto._();

  factory SchoolOfferDraftDto([void updates(SchoolOfferDraftDtoBuilder b)]) =
      _$SchoolOfferDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SchoolOfferDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SchoolOfferDraftDto> get serializer =>
      _$SchoolOfferDraftDtoSerializer();
}

class _$SchoolOfferDraftDtoSerializer
    implements PrimitiveSerializer<SchoolOfferDraftDto> {
  @override
  final Iterable<Type> types = const [
    SchoolOfferDraftDto,
    _$SchoolOfferDraftDto
  ];

  @override
  final String wireName = r'SchoolOfferDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SchoolOfferDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'valid_from';
    yield serializers.serialize(
      object.validFrom,
      specifiedType: const FullType(DateTime),
    );
    yield r'valid_to';
    yield serializers.serialize(
      object.validTo,
      specifiedType: const FullType(DateTime),
    );
    yield r'entitlement_ends_at';
    yield serializers.serialize(
      object.entitlementEndsAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'tax_code';
    yield serializers.serialize(
      object.taxCode,
      specifiedType: const FullType(String),
    );
    yield r'tax_rate';
    yield serializers.serialize(
      object.taxRate,
      specifiedType: const FullType(String),
    );
    yield r'entitlements';
    yield serializers.serialize(
      object.entitlements,
      specifiedType: const FullType(JsonObject),
    );
    yield r'terms_ref';
    yield serializers.serialize(
      object.termsRef,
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
    SchoolOfferDraftDto object, {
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
    required SchoolOfferDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'valid_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.validFrom = valueDes;
          break;
        case r'valid_to':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.validTo = valueDes;
          break;
        case r'entitlement_ends_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.entitlementEndsAt = valueDes;
          break;
        case r'tax_code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.taxCode = valueDes;
          break;
        case r'tax_rate':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.taxRate = valueDes;
          break;
        case r'entitlements':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(JsonObject),
          ) as JsonObject;
          result.entitlements = valueDes;
          break;
        case r'terms_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.termsRef = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
  SchoolOfferDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SchoolOfferDraftDtoBuilder();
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
