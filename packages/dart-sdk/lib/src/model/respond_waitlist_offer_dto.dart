//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'respond_waitlist_offer_dto.g.dart';

/// RespondWaitlistOfferDto
///
/// Properties:
/// * [intentId] - Idempotency key for this response
/// * [organizationId] - Leaf school of the offer
/// * [decision]
@BuiltValue()
abstract class RespondWaitlistOfferDto
    implements Built<RespondWaitlistOfferDto, RespondWaitlistOfferDtoBuilder> {
  /// Idempotency key for this response
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Leaf school of the offer
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'decision')
  RespondWaitlistOfferDtoDecisionEnum get decision;
  // enum decisionEnum {  accept,  decline,  };

  RespondWaitlistOfferDto._();

  factory RespondWaitlistOfferDto([
    void updates(RespondWaitlistOfferDtoBuilder b),
  ]) = _$RespondWaitlistOfferDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RespondWaitlistOfferDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RespondWaitlistOfferDto> get serializer =>
      _$RespondWaitlistOfferDtoSerializer();
}

class _$RespondWaitlistOfferDtoSerializer
    implements PrimitiveSerializer<RespondWaitlistOfferDto> {
  @override
  final Iterable<Type> types = const [
    RespondWaitlistOfferDto,
    _$RespondWaitlistOfferDto,
  ];

  @override
  final String wireName = r'RespondWaitlistOfferDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RespondWaitlistOfferDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(RespondWaitlistOfferDtoDecisionEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RespondWaitlistOfferDto object, {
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
    required RespondWaitlistOfferDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RespondWaitlistOfferDtoDecisionEnum,
                    ),
                  )
                  as RespondWaitlistOfferDtoDecisionEnum;
          result.decision = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RespondWaitlistOfferDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RespondWaitlistOfferDtoBuilder();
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

class RespondWaitlistOfferDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'accept')
  static const RespondWaitlistOfferDtoDecisionEnum accept =
      _$respondWaitlistOfferDtoDecisionEnum_accept;
  @BuiltValueEnumConst(wireName: r'decline')
  static const RespondWaitlistOfferDtoDecisionEnum decline =
      _$respondWaitlistOfferDtoDecisionEnum_decline;

  static Serializer<RespondWaitlistOfferDtoDecisionEnum> get serializer =>
      _$respondWaitlistOfferDtoDecisionEnumSerializer;

  const RespondWaitlistOfferDtoDecisionEnum._(String name) : super(name);

  static BuiltSet<RespondWaitlistOfferDtoDecisionEnum> get values =>
      _$respondWaitlistOfferDtoDecisionEnumValues;
  static RespondWaitlistOfferDtoDecisionEnum valueOf(String name) =>
      _$respondWaitlistOfferDtoDecisionEnumValueOf(name);
}
