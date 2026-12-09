//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/admissions_review_summary_dto.dart';
import 'package:brightpath_api/src/model/admissions_decision_summary_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/admissions_offer_history_item_dto.dart';
import 'package:brightpath_api/src/model/admissions_offer_response_summary_dto.dart';
import 'package:brightpath_api/src/model/admissions_capacity_reservation_summary_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_application_read_model_dto.g.dart';

/// AdmissionsApplicationReadModelDto
///
/// Properties:
/// * [id]
/// * [organizationId]
/// * [state]
/// * [version]
/// * [displayState]
/// * [evidenceChangedSinceReview] - Null when no review exists yet
/// * [createdAt]
/// * [updatedAt] - Freshness: last state change of the application
/// * [latestReview]
/// * [decision]
/// * [currentOffer]
/// * [offerHistory] - Offer versions newest first (supersession history, max 20)
/// * [capacityReservation]
/// * [offerResponse]
@BuiltValue()
abstract class AdmissionsApplicationReadModelDto
    implements
        Built<
          AdmissionsApplicationReadModelDto,
          AdmissionsApplicationReadModelDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'state')
  AdmissionsApplicationReadModelDtoStateEnum get state;
  // enum stateEnum {  DRAFT,  SUBMITTED,  UNDER_REVIEW,  DECIDED,  OFFERED,  ACCEPTED,  DECLINED,  WITHDRAWN,  };

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'display_state')
  AdmissionsApplicationReadModelDtoDisplayStateEnum get displayState;
  // enum displayStateEnum {  NOT_DECIDED,  DECIDED_NO_OFFER,  PENDING_NOT_ADMITTED,  OFFER_EXPIRED,  OFFER_ACCEPTED_NOT_ENROLLED,  DECLINED,  WITHDRAWN,  };

  /// Null when no review exists yet
  @BuiltValueField(wireName: r'evidence_changed_since_review')
  bool? get evidenceChangedSinceReview;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  /// Freshness: last state change of the application
  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  @BuiltValueField(wireName: r'latest_review')
  AdmissionsReviewSummaryDto? get latestReview;

  @BuiltValueField(wireName: r'decision')
  AdmissionsDecisionSummaryDto? get decision;

  @BuiltValueField(wireName: r'current_offer')
  AdmissionsOfferHistoryItemDto? get currentOffer;

  /// Offer versions newest first (supersession history, max 20)
  @BuiltValueField(wireName: r'offer_history')
  BuiltList<AdmissionsOfferHistoryItemDto> get offerHistory;

  @BuiltValueField(wireName: r'capacity_reservation')
  AdmissionsCapacityReservationSummaryDto? get capacityReservation;

  @BuiltValueField(wireName: r'offer_response')
  AdmissionsOfferResponseSummaryDto? get offerResponse;

  AdmissionsApplicationReadModelDto._();

  factory AdmissionsApplicationReadModelDto([
    void updates(AdmissionsApplicationReadModelDtoBuilder b),
  ]) = _$AdmissionsApplicationReadModelDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsApplicationReadModelDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsApplicationReadModelDto> get serializer =>
      _$AdmissionsApplicationReadModelDtoSerializer();
}

class _$AdmissionsApplicationReadModelDtoSerializer
    implements PrimitiveSerializer<AdmissionsApplicationReadModelDto> {
  @override
  final Iterable<Type> types = const [
    AdmissionsApplicationReadModelDto,
    _$AdmissionsApplicationReadModelDto,
  ];

  @override
  final String wireName = r'AdmissionsApplicationReadModelDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsApplicationReadModelDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(AdmissionsApplicationReadModelDtoStateEnum),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'display_state';
    yield serializers.serialize(
      object.displayState,
      specifiedType: const FullType(
        AdmissionsApplicationReadModelDtoDisplayStateEnum,
      ),
    );
    yield r'evidence_changed_since_review';
    yield object.evidenceChangedSinceReview == null
        ? null
        : serializers.serialize(
            object.evidenceChangedSinceReview,
            specifiedType: const FullType.nullable(bool),
          );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'updated_at';
    yield serializers.serialize(
      object.updatedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'latest_review';
    yield object.latestReview == null
        ? null
        : serializers.serialize(
            object.latestReview,
            specifiedType: const FullType.nullable(AdmissionsReviewSummaryDto),
          );
    yield r'decision';
    yield object.decision == null
        ? null
        : serializers.serialize(
            object.decision,
            specifiedType: const FullType.nullable(
              AdmissionsDecisionSummaryDto,
            ),
          );
    yield r'current_offer';
    yield object.currentOffer == null
        ? null
        : serializers.serialize(
            object.currentOffer,
            specifiedType: const FullType.nullable(
              AdmissionsOfferHistoryItemDto,
            ),
          );
    yield r'offer_history';
    yield serializers.serialize(
      object.offerHistory,
      specifiedType: const FullType(BuiltList, [
        FullType(AdmissionsOfferHistoryItemDto),
      ]),
    );
    yield r'capacity_reservation';
    yield object.capacityReservation == null
        ? null
        : serializers.serialize(
            object.capacityReservation,
            specifiedType: const FullType.nullable(
              AdmissionsCapacityReservationSummaryDto,
            ),
          );
    yield r'offer_response';
    yield object.offerResponse == null
        ? null
        : serializers.serialize(
            object.offerResponse,
            specifiedType: const FullType.nullable(
              AdmissionsOfferResponseSummaryDto,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdmissionsApplicationReadModelDto object, {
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
    required AdmissionsApplicationReadModelDtoBuilder result,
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AdmissionsApplicationReadModelDtoStateEnum,
                    ),
                  )
                  as AdmissionsApplicationReadModelDtoStateEnum;
          result.state = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'display_state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AdmissionsApplicationReadModelDtoDisplayStateEnum,
                    ),
                  )
                  as AdmissionsApplicationReadModelDtoDisplayStateEnum;
          result.displayState = valueDes;
          break;
        case r'evidence_changed_since_review':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(bool),
                  )
                  as bool?;
          if (valueDes == null) continue;
          result.evidenceChangedSinceReview = valueDes;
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
        case r'updated_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.updatedAt = valueDes;
          break;
        case r'latest_review':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AdmissionsReviewSummaryDto,
                    ),
                  )
                  as AdmissionsReviewSummaryDto?;
          if (valueDes == null) continue;
          result.latestReview.replace(valueDes);
          break;
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AdmissionsDecisionSummaryDto,
                    ),
                  )
                  as AdmissionsDecisionSummaryDto?;
          if (valueDes == null) continue;
          result.decision.replace(valueDes);
          break;
        case r'current_offer':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AdmissionsOfferHistoryItemDto,
                    ),
                  )
                  as AdmissionsOfferHistoryItemDto?;
          if (valueDes == null) continue;
          result.currentOffer.replace(valueDes);
          break;
        case r'offer_history':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(AdmissionsOfferHistoryItemDto),
                    ]),
                  )
                  as BuiltList<AdmissionsOfferHistoryItemDto>;
          result.offerHistory.replace(valueDes);
          break;
        case r'capacity_reservation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AdmissionsCapacityReservationSummaryDto,
                    ),
                  )
                  as AdmissionsCapacityReservationSummaryDto?;
          if (valueDes == null) continue;
          result.capacityReservation.replace(valueDes);
          break;
        case r'offer_response':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      AdmissionsOfferResponseSummaryDto,
                    ),
                  )
                  as AdmissionsOfferResponseSummaryDto?;
          if (valueDes == null) continue;
          result.offerResponse.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AdmissionsApplicationReadModelDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsApplicationReadModelDtoBuilder();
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

class AdmissionsApplicationReadModelDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DRAFT')
  static const AdmissionsApplicationReadModelDtoStateEnum DRAFT =
      _$admissionsApplicationReadModelDtoStateEnum_DRAFT;
  @BuiltValueEnumConst(wireName: r'SUBMITTED')
  static const AdmissionsApplicationReadModelDtoStateEnum SUBMITTED =
      _$admissionsApplicationReadModelDtoStateEnum_SUBMITTED;
  @BuiltValueEnumConst(wireName: r'UNDER_REVIEW')
  static const AdmissionsApplicationReadModelDtoStateEnum UNDER_REVIEW =
      _$admissionsApplicationReadModelDtoStateEnum_UNDER_REVIEW;
  @BuiltValueEnumConst(wireName: r'DECIDED')
  static const AdmissionsApplicationReadModelDtoStateEnum DECIDED =
      _$admissionsApplicationReadModelDtoStateEnum_DECIDED;
  @BuiltValueEnumConst(wireName: r'OFFERED')
  static const AdmissionsApplicationReadModelDtoStateEnum OFFERED =
      _$admissionsApplicationReadModelDtoStateEnum_OFFERED;
  @BuiltValueEnumConst(wireName: r'ACCEPTED')
  static const AdmissionsApplicationReadModelDtoStateEnum ACCEPTED =
      _$admissionsApplicationReadModelDtoStateEnum_ACCEPTED;
  @BuiltValueEnumConst(wireName: r'DECLINED')
  static const AdmissionsApplicationReadModelDtoStateEnum DECLINED =
      _$admissionsApplicationReadModelDtoStateEnum_DECLINED;
  @BuiltValueEnumConst(wireName: r'WITHDRAWN')
  static const AdmissionsApplicationReadModelDtoStateEnum WITHDRAWN =
      _$admissionsApplicationReadModelDtoStateEnum_WITHDRAWN;

  static Serializer<AdmissionsApplicationReadModelDtoStateEnum>
  get serializer => _$admissionsApplicationReadModelDtoStateEnumSerializer;

  const AdmissionsApplicationReadModelDtoStateEnum._(String name) : super(name);

  static BuiltSet<AdmissionsApplicationReadModelDtoStateEnum> get values =>
      _$admissionsApplicationReadModelDtoStateEnumValues;
  static AdmissionsApplicationReadModelDtoStateEnum valueOf(String name) =>
      _$admissionsApplicationReadModelDtoStateEnumValueOf(name);
}

class AdmissionsApplicationReadModelDtoDisplayStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NOT_DECIDED')
  static const AdmissionsApplicationReadModelDtoDisplayStateEnum NOT_DECIDED =
      _$admissionsApplicationReadModelDtoDisplayStateEnum_NOT_DECIDED;
  @BuiltValueEnumConst(wireName: r'DECIDED_NO_OFFER')
  static const AdmissionsApplicationReadModelDtoDisplayStateEnum
  DECIDED_NO_OFFER =
      _$admissionsApplicationReadModelDtoDisplayStateEnum_DECIDED_NO_OFFER;
  @BuiltValueEnumConst(wireName: r'PENDING_NOT_ADMITTED')
  static const AdmissionsApplicationReadModelDtoDisplayStateEnum
  PENDING_NOT_ADMITTED =
      _$admissionsApplicationReadModelDtoDisplayStateEnum_PENDING_NOT_ADMITTED;
  @BuiltValueEnumConst(wireName: r'OFFER_EXPIRED')
  static const AdmissionsApplicationReadModelDtoDisplayStateEnum OFFER_EXPIRED =
      _$admissionsApplicationReadModelDtoDisplayStateEnum_OFFER_EXPIRED;
  @BuiltValueEnumConst(wireName: r'OFFER_ACCEPTED_NOT_ENROLLED')
  static const AdmissionsApplicationReadModelDtoDisplayStateEnum
  OFFER_ACCEPTED_NOT_ENROLLED =
      _$admissionsApplicationReadModelDtoDisplayStateEnum_OFFER_ACCEPTED_NOT_ENROLLED;
  @BuiltValueEnumConst(wireName: r'DECLINED')
  static const AdmissionsApplicationReadModelDtoDisplayStateEnum DECLINED =
      _$admissionsApplicationReadModelDtoDisplayStateEnum_DECLINED;
  @BuiltValueEnumConst(wireName: r'WITHDRAWN')
  static const AdmissionsApplicationReadModelDtoDisplayStateEnum WITHDRAWN =
      _$admissionsApplicationReadModelDtoDisplayStateEnum_WITHDRAWN;

  static Serializer<AdmissionsApplicationReadModelDtoDisplayStateEnum>
  get serializer =>
      _$admissionsApplicationReadModelDtoDisplayStateEnumSerializer;

  const AdmissionsApplicationReadModelDtoDisplayStateEnum._(String name)
    : super(name);

  static BuiltSet<AdmissionsApplicationReadModelDtoDisplayStateEnum>
  get values => _$admissionsApplicationReadModelDtoDisplayStateEnumValues;
  static AdmissionsApplicationReadModelDtoDisplayStateEnum valueOf(
    String name,
  ) => _$admissionsApplicationReadModelDtoDisplayStateEnumValueOf(name);
}
