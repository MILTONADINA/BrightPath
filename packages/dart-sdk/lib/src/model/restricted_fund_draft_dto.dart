//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'restricted_fund_draft_dto.g.dart';

/// RestrictedFundDraftDto
///
/// Properties:
/// * [organizationId]
/// * [name]
/// * [intentId] - Replay key for this draft
/// * [purposeRef]
/// * [currency] - ISO 4217 code; fixed once approved
@BuiltValue()
abstract class RestrictedFundDraftDto
    implements Built<RestrictedFundDraftDto, RestrictedFundDraftDtoBuilder> {
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'name')
  String get name;

  /// Replay key for this draft
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'purpose_ref')
  String get purposeRef;

  /// ISO 4217 code; fixed once approved
  @BuiltValueField(wireName: r'currency')
  String get currency;

  RestrictedFundDraftDto._();

  factory RestrictedFundDraftDto(
          [void updates(RestrictedFundDraftDtoBuilder b)]) =
      _$RestrictedFundDraftDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RestrictedFundDraftDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RestrictedFundDraftDto> get serializer =>
      _$RestrictedFundDraftDtoSerializer();
}

class _$RestrictedFundDraftDtoSerializer
    implements PrimitiveSerializer<RestrictedFundDraftDto> {
  @override
  final Iterable<Type> types = const [
    RestrictedFundDraftDto,
    _$RestrictedFundDraftDto
  ];

  @override
  final String wireName = r'RestrictedFundDraftDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RestrictedFundDraftDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'name';
    yield serializers.serialize(
      object.name,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'purpose_ref';
    yield serializers.serialize(
      object.purposeRef,
      specifiedType: const FullType(String),
    );
    yield r'currency';
    yield serializers.serialize(
      object.currency,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RestrictedFundDraftDto object, {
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
    required RestrictedFundDraftDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.name = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'purpose_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.purposeRef = valueDes;
          break;
        case r'currency':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.currency = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RestrictedFundDraftDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RestrictedFundDraftDtoBuilder();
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
