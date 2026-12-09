//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_offer_response_view_dto.g.dart';

/// AdmissionsOfferResponseViewDto
///
/// Properties:
/// * [id]
/// * [offerId]
/// * [applicationId]
/// * [response]
/// * [offerVersion]
/// * [authorityBasis]
/// * [capacityOutcome] - Capacity outcome of this response: the reservation stays held for an acceptance, is released once for a decline or withdrawal, or none was held
/// * [intentId]
/// * [createdAt]
@BuiltValue()
abstract class AdmissionsOfferResponseViewDto
    implements
        Built<
          AdmissionsOfferResponseViewDto,
          AdmissionsOfferResponseViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'offer_id')
  String get offerId;

  @BuiltValueField(wireName: r'application_id')
  String get applicationId;

  @BuiltValueField(wireName: r'response')
  AdmissionsOfferResponseViewDtoResponseEnum get response;
  // enum responseEnum {  ACCEPTED,  DECLINED,  WITHDRAWN,  };

  @BuiltValueField(wireName: r'offer_version')
  num get offerVersion;

  @BuiltValueField(wireName: r'authority_basis')
  AdmissionsOfferResponseViewDtoAuthorityBasisEnum get authorityBasis;
  // enum authorityBasisEnum {  APPLICANT,  REPRESENTATIVE,  };

  /// Capacity outcome of this response: the reservation stays held for an acceptance, is released once for a decline or withdrawal, or none was held
  @BuiltValueField(wireName: r'capacity_outcome')
  AdmissionsOfferResponseViewDtoCapacityOutcomeEnum get capacityOutcome;
  // enum capacityOutcomeEnum {  HELD_FOR_ACCEPTANCE,  RELEASED,  NONE,  };

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AdmissionsOfferResponseViewDto._();

  factory AdmissionsOfferResponseViewDto([
    void updates(AdmissionsOfferResponseViewDtoBuilder b),
  ]) = _$AdmissionsOfferResponseViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsOfferResponseViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsOfferResponseViewDto> get serializer =>
      _$AdmissionsOfferResponseViewDtoSerializer();
}

class _$AdmissionsOfferResponseViewDtoSerializer
    implements PrimitiveSerializer<AdmissionsOfferResponseViewDto> {
  @override
  final Iterable<Type> types = const [
    AdmissionsOfferResponseViewDto,
    _$AdmissionsOfferResponseViewDto,
  ];

  @override
  final String wireName = r'AdmissionsOfferResponseViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsOfferResponseViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'offer_id';
    yield serializers.serialize(
      object.offerId,
      specifiedType: const FullType(String),
    );
    yield r'application_id';
    yield serializers.serialize(
      object.applicationId,
      specifiedType: const FullType(String),
    );
    yield r'response';
    yield serializers.serialize(
      object.response,
      specifiedType: const FullType(AdmissionsOfferResponseViewDtoResponseEnum),
    );
    yield r'offer_version';
    yield serializers.serialize(
      object.offerVersion,
      specifiedType: const FullType(num),
    );
    yield r'authority_basis';
    yield serializers.serialize(
      object.authorityBasis,
      specifiedType: const FullType(
        AdmissionsOfferResponseViewDtoAuthorityBasisEnum,
      ),
    );
    yield r'capacity_outcome';
    yield serializers.serialize(
      object.capacityOutcome,
      specifiedType: const FullType(
        AdmissionsOfferResponseViewDtoCapacityOutcomeEnum,
      ),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdmissionsOfferResponseViewDto object, {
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
    required AdmissionsOfferResponseViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'offer_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offerId = valueDes;
          break;
        case r'application_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.applicationId = valueDes;
          break;
        case r'response':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AdmissionsOfferResponseViewDtoResponseEnum,
                    ),
                  )
                  as AdmissionsOfferResponseViewDtoResponseEnum;
          result.response = valueDes;
          break;
        case r'offer_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.offerVersion = valueDes;
          break;
        case r'authority_basis':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AdmissionsOfferResponseViewDtoAuthorityBasisEnum,
                    ),
                  )
                  as AdmissionsOfferResponseViewDtoAuthorityBasisEnum;
          result.authorityBasis = valueDes;
          break;
        case r'capacity_outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AdmissionsOfferResponseViewDtoCapacityOutcomeEnum,
                    ),
                  )
                  as AdmissionsOfferResponseViewDtoCapacityOutcomeEnum;
          result.capacityOutcome = valueDes;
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
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AdmissionsOfferResponseViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsOfferResponseViewDtoBuilder();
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

class AdmissionsOfferResponseViewDtoResponseEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ACCEPTED')
  static const AdmissionsOfferResponseViewDtoResponseEnum ACCEPTED =
      _$admissionsOfferResponseViewDtoResponseEnum_ACCEPTED;
  @BuiltValueEnumConst(wireName: r'DECLINED')
  static const AdmissionsOfferResponseViewDtoResponseEnum DECLINED =
      _$admissionsOfferResponseViewDtoResponseEnum_DECLINED;
  @BuiltValueEnumConst(wireName: r'WITHDRAWN')
  static const AdmissionsOfferResponseViewDtoResponseEnum WITHDRAWN =
      _$admissionsOfferResponseViewDtoResponseEnum_WITHDRAWN;

  static Serializer<AdmissionsOfferResponseViewDtoResponseEnum>
  get serializer => _$admissionsOfferResponseViewDtoResponseEnumSerializer;

  const AdmissionsOfferResponseViewDtoResponseEnum._(String name) : super(name);

  static BuiltSet<AdmissionsOfferResponseViewDtoResponseEnum> get values =>
      _$admissionsOfferResponseViewDtoResponseEnumValues;
  static AdmissionsOfferResponseViewDtoResponseEnum valueOf(String name) =>
      _$admissionsOfferResponseViewDtoResponseEnumValueOf(name);
}

class AdmissionsOfferResponseViewDtoAuthorityBasisEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'APPLICANT')
  static const AdmissionsOfferResponseViewDtoAuthorityBasisEnum APPLICANT =
      _$admissionsOfferResponseViewDtoAuthorityBasisEnum_APPLICANT;
  @BuiltValueEnumConst(wireName: r'REPRESENTATIVE')
  static const AdmissionsOfferResponseViewDtoAuthorityBasisEnum REPRESENTATIVE =
      _$admissionsOfferResponseViewDtoAuthorityBasisEnum_REPRESENTATIVE;

  static Serializer<AdmissionsOfferResponseViewDtoAuthorityBasisEnum>
  get serializer =>
      _$admissionsOfferResponseViewDtoAuthorityBasisEnumSerializer;

  const AdmissionsOfferResponseViewDtoAuthorityBasisEnum._(String name)
    : super(name);

  static BuiltSet<AdmissionsOfferResponseViewDtoAuthorityBasisEnum>
  get values => _$admissionsOfferResponseViewDtoAuthorityBasisEnumValues;
  static AdmissionsOfferResponseViewDtoAuthorityBasisEnum valueOf(
    String name,
  ) => _$admissionsOfferResponseViewDtoAuthorityBasisEnumValueOf(name);
}

class AdmissionsOfferResponseViewDtoCapacityOutcomeEnum extends EnumClass {
  /// Capacity outcome of this response: the reservation stays held for an acceptance, is released once for a decline or withdrawal, or none was held
  @BuiltValueEnumConst(wireName: r'HELD_FOR_ACCEPTANCE')
  static const AdmissionsOfferResponseViewDtoCapacityOutcomeEnum
  HELD_FOR_ACCEPTANCE =
      _$admissionsOfferResponseViewDtoCapacityOutcomeEnum_HELD_FOR_ACCEPTANCE;

  /// Capacity outcome of this response: the reservation stays held for an acceptance, is released once for a decline or withdrawal, or none was held
  @BuiltValueEnumConst(wireName: r'RELEASED')
  static const AdmissionsOfferResponseViewDtoCapacityOutcomeEnum RELEASED =
      _$admissionsOfferResponseViewDtoCapacityOutcomeEnum_RELEASED;

  /// Capacity outcome of this response: the reservation stays held for an acceptance, is released once for a decline or withdrawal, or none was held
  @BuiltValueEnumConst(wireName: r'NONE')
  static const AdmissionsOfferResponseViewDtoCapacityOutcomeEnum NONE =
      _$admissionsOfferResponseViewDtoCapacityOutcomeEnum_NONE;

  static Serializer<AdmissionsOfferResponseViewDtoCapacityOutcomeEnum>
  get serializer =>
      _$admissionsOfferResponseViewDtoCapacityOutcomeEnumSerializer;

  const AdmissionsOfferResponseViewDtoCapacityOutcomeEnum._(String name)
    : super(name);

  static BuiltSet<AdmissionsOfferResponseViewDtoCapacityOutcomeEnum>
  get values => _$admissionsOfferResponseViewDtoCapacityOutcomeEnumValues;
  static AdmissionsOfferResponseViewDtoCapacityOutcomeEnum valueOf(
    String name,
  ) => _$admissionsOfferResponseViewDtoCapacityOutcomeEnumValueOf(name);
}
