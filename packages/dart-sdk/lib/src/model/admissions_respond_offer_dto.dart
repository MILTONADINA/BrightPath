//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_respond_offer_dto.g.dart';

/// AdmissionsRespondOfferDto
///
/// Properties:
/// * [intentId] - Client-generated stable intent identifier for replay
/// * [organizationId] - School leaf organization id
/// * [response] - Response to the current offer
/// * [offerVersion] - Offer version the respondent read
@BuiltValue()
abstract class AdmissionsRespondOfferDto
    implements
        Built<AdmissionsRespondOfferDto, AdmissionsRespondOfferDtoBuilder> {
  /// Client-generated stable intent identifier for replay
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// School leaf organization id
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Response to the current offer
  @BuiltValueField(wireName: r'response')
  AdmissionsRespondOfferDtoResponseEnum get response;
  // enum responseEnum {  ACCEPTED,  DECLINED,  WITHDRAWN,  };

  /// Offer version the respondent read
  @BuiltValueField(wireName: r'offer_version')
  num get offerVersion;

  AdmissionsRespondOfferDto._();

  factory AdmissionsRespondOfferDto([
    void updates(AdmissionsRespondOfferDtoBuilder b),
  ]) = _$AdmissionsRespondOfferDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsRespondOfferDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsRespondOfferDto> get serializer =>
      _$AdmissionsRespondOfferDtoSerializer();
}

class _$AdmissionsRespondOfferDtoSerializer
    implements PrimitiveSerializer<AdmissionsRespondOfferDto> {
  @override
  final Iterable<Type> types = const [
    AdmissionsRespondOfferDto,
    _$AdmissionsRespondOfferDto,
  ];

  @override
  final String wireName = r'AdmissionsRespondOfferDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsRespondOfferDto object, {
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
    yield r'response';
    yield serializers.serialize(
      object.response,
      specifiedType: const FullType(AdmissionsRespondOfferDtoResponseEnum),
    );
    yield r'offer_version';
    yield serializers.serialize(
      object.offerVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdmissionsRespondOfferDto object, {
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
    required AdmissionsRespondOfferDtoBuilder result,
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
        case r'response':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AdmissionsRespondOfferDtoResponseEnum,
                    ),
                  )
                  as AdmissionsRespondOfferDtoResponseEnum;
          result.response = valueDes;
          break;
        case r'offer_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.offerVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AdmissionsRespondOfferDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsRespondOfferDtoBuilder();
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

class AdmissionsRespondOfferDtoResponseEnum extends EnumClass {
  /// Response to the current offer
  @BuiltValueEnumConst(wireName: r'ACCEPTED')
  static const AdmissionsRespondOfferDtoResponseEnum ACCEPTED =
      _$admissionsRespondOfferDtoResponseEnum_ACCEPTED;

  /// Response to the current offer
  @BuiltValueEnumConst(wireName: r'DECLINED')
  static const AdmissionsRespondOfferDtoResponseEnum DECLINED =
      _$admissionsRespondOfferDtoResponseEnum_DECLINED;

  /// Response to the current offer
  @BuiltValueEnumConst(wireName: r'WITHDRAWN')
  static const AdmissionsRespondOfferDtoResponseEnum WITHDRAWN =
      _$admissionsRespondOfferDtoResponseEnum_WITHDRAWN;

  static Serializer<AdmissionsRespondOfferDtoResponseEnum> get serializer =>
      _$admissionsRespondOfferDtoResponseEnumSerializer;

  const AdmissionsRespondOfferDtoResponseEnum._(String name) : super(name);

  static BuiltSet<AdmissionsRespondOfferDtoResponseEnum> get values =>
      _$admissionsRespondOfferDtoResponseEnumValues;
  static AdmissionsRespondOfferDtoResponseEnum valueOf(String name) =>
      _$admissionsRespondOfferDtoResponseEnumValueOf(name);
}
