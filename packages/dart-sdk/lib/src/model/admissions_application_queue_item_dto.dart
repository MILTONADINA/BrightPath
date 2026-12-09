//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_application_queue_item_dto.g.dart';

/// AdmissionsApplicationQueueItemDto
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
@BuiltValue()
abstract class AdmissionsApplicationQueueItemDto
    implements
        Built<
          AdmissionsApplicationQueueItemDto,
          AdmissionsApplicationQueueItemDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'state')
  AdmissionsApplicationQueueItemDtoStateEnum get state;
  // enum stateEnum {  DRAFT,  SUBMITTED,  UNDER_REVIEW,  DECIDED,  OFFERED,  ACCEPTED,  DECLINED,  WITHDRAWN,  };

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'display_state')
  AdmissionsApplicationQueueItemDtoDisplayStateEnum get displayState;
  // enum displayStateEnum {  NOT_DECIDED,  DECIDED_NO_OFFER,  PENDING_NOT_ADMITTED,  OFFER_EXPIRED,  OFFER_ACCEPTED_NOT_ENROLLED,  DECLINED,  WITHDRAWN,  };

  /// Null when no review exists yet
  @BuiltValueField(wireName: r'evidence_changed_since_review')
  bool? get evidenceChangedSinceReview;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  /// Freshness: last state change of the application
  @BuiltValueField(wireName: r'updated_at')
  DateTime get updatedAt;

  AdmissionsApplicationQueueItemDto._();

  factory AdmissionsApplicationQueueItemDto([
    void updates(AdmissionsApplicationQueueItemDtoBuilder b),
  ]) = _$AdmissionsApplicationQueueItemDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsApplicationQueueItemDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsApplicationQueueItemDto> get serializer =>
      _$AdmissionsApplicationQueueItemDtoSerializer();
}

class _$AdmissionsApplicationQueueItemDtoSerializer
    implements PrimitiveSerializer<AdmissionsApplicationQueueItemDto> {
  @override
  final Iterable<Type> types = const [
    AdmissionsApplicationQueueItemDto,
    _$AdmissionsApplicationQueueItemDto,
  ];

  @override
  final String wireName = r'AdmissionsApplicationQueueItemDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsApplicationQueueItemDto object, {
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
      specifiedType: const FullType(AdmissionsApplicationQueueItemDtoStateEnum),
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
        AdmissionsApplicationQueueItemDtoDisplayStateEnum,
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
  }

  @override
  Object serialize(
    Serializers serializers,
    AdmissionsApplicationQueueItemDto object, {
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
    required AdmissionsApplicationQueueItemDtoBuilder result,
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
                      AdmissionsApplicationQueueItemDtoStateEnum,
                    ),
                  )
                  as AdmissionsApplicationQueueItemDtoStateEnum;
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
                      AdmissionsApplicationQueueItemDtoDisplayStateEnum,
                    ),
                  )
                  as AdmissionsApplicationQueueItemDtoDisplayStateEnum;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AdmissionsApplicationQueueItemDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsApplicationQueueItemDtoBuilder();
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

class AdmissionsApplicationQueueItemDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'DRAFT')
  static const AdmissionsApplicationQueueItemDtoStateEnum DRAFT =
      _$admissionsApplicationQueueItemDtoStateEnum_DRAFT;
  @BuiltValueEnumConst(wireName: r'SUBMITTED')
  static const AdmissionsApplicationQueueItemDtoStateEnum SUBMITTED =
      _$admissionsApplicationQueueItemDtoStateEnum_SUBMITTED;
  @BuiltValueEnumConst(wireName: r'UNDER_REVIEW')
  static const AdmissionsApplicationQueueItemDtoStateEnum UNDER_REVIEW =
      _$admissionsApplicationQueueItemDtoStateEnum_UNDER_REVIEW;
  @BuiltValueEnumConst(wireName: r'DECIDED')
  static const AdmissionsApplicationQueueItemDtoStateEnum DECIDED =
      _$admissionsApplicationQueueItemDtoStateEnum_DECIDED;
  @BuiltValueEnumConst(wireName: r'OFFERED')
  static const AdmissionsApplicationQueueItemDtoStateEnum OFFERED =
      _$admissionsApplicationQueueItemDtoStateEnum_OFFERED;
  @BuiltValueEnumConst(wireName: r'ACCEPTED')
  static const AdmissionsApplicationQueueItemDtoStateEnum ACCEPTED =
      _$admissionsApplicationQueueItemDtoStateEnum_ACCEPTED;
  @BuiltValueEnumConst(wireName: r'DECLINED')
  static const AdmissionsApplicationQueueItemDtoStateEnum DECLINED =
      _$admissionsApplicationQueueItemDtoStateEnum_DECLINED;
  @BuiltValueEnumConst(wireName: r'WITHDRAWN')
  static const AdmissionsApplicationQueueItemDtoStateEnum WITHDRAWN =
      _$admissionsApplicationQueueItemDtoStateEnum_WITHDRAWN;

  static Serializer<AdmissionsApplicationQueueItemDtoStateEnum>
  get serializer => _$admissionsApplicationQueueItemDtoStateEnumSerializer;

  const AdmissionsApplicationQueueItemDtoStateEnum._(String name) : super(name);

  static BuiltSet<AdmissionsApplicationQueueItemDtoStateEnum> get values =>
      _$admissionsApplicationQueueItemDtoStateEnumValues;
  static AdmissionsApplicationQueueItemDtoStateEnum valueOf(String name) =>
      _$admissionsApplicationQueueItemDtoStateEnumValueOf(name);
}

class AdmissionsApplicationQueueItemDtoDisplayStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NOT_DECIDED')
  static const AdmissionsApplicationQueueItemDtoDisplayStateEnum NOT_DECIDED =
      _$admissionsApplicationQueueItemDtoDisplayStateEnum_NOT_DECIDED;
  @BuiltValueEnumConst(wireName: r'DECIDED_NO_OFFER')
  static const AdmissionsApplicationQueueItemDtoDisplayStateEnum
  DECIDED_NO_OFFER =
      _$admissionsApplicationQueueItemDtoDisplayStateEnum_DECIDED_NO_OFFER;
  @BuiltValueEnumConst(wireName: r'PENDING_NOT_ADMITTED')
  static const AdmissionsApplicationQueueItemDtoDisplayStateEnum
  PENDING_NOT_ADMITTED =
      _$admissionsApplicationQueueItemDtoDisplayStateEnum_PENDING_NOT_ADMITTED;
  @BuiltValueEnumConst(wireName: r'OFFER_EXPIRED')
  static const AdmissionsApplicationQueueItemDtoDisplayStateEnum OFFER_EXPIRED =
      _$admissionsApplicationQueueItemDtoDisplayStateEnum_OFFER_EXPIRED;
  @BuiltValueEnumConst(wireName: r'OFFER_ACCEPTED_NOT_ENROLLED')
  static const AdmissionsApplicationQueueItemDtoDisplayStateEnum
  OFFER_ACCEPTED_NOT_ENROLLED =
      _$admissionsApplicationQueueItemDtoDisplayStateEnum_OFFER_ACCEPTED_NOT_ENROLLED;
  @BuiltValueEnumConst(wireName: r'DECLINED')
  static const AdmissionsApplicationQueueItemDtoDisplayStateEnum DECLINED =
      _$admissionsApplicationQueueItemDtoDisplayStateEnum_DECLINED;
  @BuiltValueEnumConst(wireName: r'WITHDRAWN')
  static const AdmissionsApplicationQueueItemDtoDisplayStateEnum WITHDRAWN =
      _$admissionsApplicationQueueItemDtoDisplayStateEnum_WITHDRAWN;

  static Serializer<AdmissionsApplicationQueueItemDtoDisplayStateEnum>
  get serializer =>
      _$admissionsApplicationQueueItemDtoDisplayStateEnumSerializer;

  const AdmissionsApplicationQueueItemDtoDisplayStateEnum._(String name)
    : super(name);

  static BuiltSet<AdmissionsApplicationQueueItemDtoDisplayStateEnum>
  get values => _$admissionsApplicationQueueItemDtoDisplayStateEnumValues;
  static AdmissionsApplicationQueueItemDtoDisplayStateEnum valueOf(
    String name,
  ) => _$admissionsApplicationQueueItemDtoDisplayStateEnumValueOf(name);
}
