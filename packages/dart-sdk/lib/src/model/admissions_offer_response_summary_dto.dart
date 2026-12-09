//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_offer_response_summary_dto.g.dart';

/// AdmissionsOfferResponseSummaryDto
///
/// Properties:
/// * [id]
/// * [offerId]
/// * [offerVersion]
/// * [response]
/// * [capacityOutcome]
/// * [createdAt]
@BuiltValue()
abstract class AdmissionsOfferResponseSummaryDto
    implements
        Built<
          AdmissionsOfferResponseSummaryDto,
          AdmissionsOfferResponseSummaryDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'offer_id')
  String get offerId;

  @BuiltValueField(wireName: r'offer_version')
  num get offerVersion;

  @BuiltValueField(wireName: r'response')
  AdmissionsOfferResponseSummaryDtoResponseEnum get response;
  // enum responseEnum {  ACCEPTED,  DECLINED,  WITHDRAWN,  };

  @BuiltValueField(wireName: r'capacity_outcome')
  String get capacityOutcome;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  AdmissionsOfferResponseSummaryDto._();

  factory AdmissionsOfferResponseSummaryDto([
    void updates(AdmissionsOfferResponseSummaryDtoBuilder b),
  ]) = _$AdmissionsOfferResponseSummaryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsOfferResponseSummaryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsOfferResponseSummaryDto> get serializer =>
      _$AdmissionsOfferResponseSummaryDtoSerializer();
}

class _$AdmissionsOfferResponseSummaryDtoSerializer
    implements PrimitiveSerializer<AdmissionsOfferResponseSummaryDto> {
  @override
  final Iterable<Type> types = const [
    AdmissionsOfferResponseSummaryDto,
    _$AdmissionsOfferResponseSummaryDto,
  ];

  @override
  final String wireName = r'AdmissionsOfferResponseSummaryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsOfferResponseSummaryDto object, {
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
    yield r'offer_version';
    yield serializers.serialize(
      object.offerVersion,
      specifiedType: const FullType(num),
    );
    yield r'response';
    yield serializers.serialize(
      object.response,
      specifiedType: const FullType(
        AdmissionsOfferResponseSummaryDtoResponseEnum,
      ),
    );
    yield r'capacity_outcome';
    yield serializers.serialize(
      object.capacityOutcome,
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
    AdmissionsOfferResponseSummaryDto object, {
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
    required AdmissionsOfferResponseSummaryDtoBuilder result,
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
        case r'offer_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.offerVersion = valueDes;
          break;
        case r'response':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AdmissionsOfferResponseSummaryDtoResponseEnum,
                    ),
                  )
                  as AdmissionsOfferResponseSummaryDtoResponseEnum;
          result.response = valueDes;
          break;
        case r'capacity_outcome':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.capacityOutcome = valueDes;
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
  AdmissionsOfferResponseSummaryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsOfferResponseSummaryDtoBuilder();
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

class AdmissionsOfferResponseSummaryDtoResponseEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'ACCEPTED')
  static const AdmissionsOfferResponseSummaryDtoResponseEnum ACCEPTED =
      _$admissionsOfferResponseSummaryDtoResponseEnum_ACCEPTED;
  @BuiltValueEnumConst(wireName: r'DECLINED')
  static const AdmissionsOfferResponseSummaryDtoResponseEnum DECLINED =
      _$admissionsOfferResponseSummaryDtoResponseEnum_DECLINED;
  @BuiltValueEnumConst(wireName: r'WITHDRAWN')
  static const AdmissionsOfferResponseSummaryDtoResponseEnum WITHDRAWN =
      _$admissionsOfferResponseSummaryDtoResponseEnum_WITHDRAWN;

  static Serializer<AdmissionsOfferResponseSummaryDtoResponseEnum>
  get serializer => _$admissionsOfferResponseSummaryDtoResponseEnumSerializer;

  const AdmissionsOfferResponseSummaryDtoResponseEnum._(String name)
    : super(name);

  static BuiltSet<AdmissionsOfferResponseSummaryDtoResponseEnum> get values =>
      _$admissionsOfferResponseSummaryDtoResponseEnumValues;
  static AdmissionsOfferResponseSummaryDtoResponseEnum valueOf(String name) =>
      _$admissionsOfferResponseSummaryDtoResponseEnumValueOf(name);
}
