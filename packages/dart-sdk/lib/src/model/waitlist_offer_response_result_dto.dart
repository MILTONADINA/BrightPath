//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'waitlist_offer_response_result_dto.g.dart';

/// WaitlistOfferResponseResultDto
///
/// Properties:
/// * [status]
/// * [replayed] - True when the same intent was answered before
/// * [offerId]
/// * [offeringId]
/// * [respondedAt]
/// * [expiresAt]
/// * [seatReoffered] - Whether the released seat was offered to the next eligible position (decline only); the next learner is never disclosed
/// * [enrolled]
/// * [reserved]
@BuiltValue()
abstract class WaitlistOfferResponseResultDto
    implements
        Built<
          WaitlistOfferResponseResultDto,
          WaitlistOfferResponseResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'status')
  WaitlistOfferResponseResultDtoStatusEnum get status;
  // enum statusEnum {  accepted,  declined,  };

  /// True when the same intent was answered before
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  @BuiltValueField(wireName: r'offer_id')
  String get offerId;

  @BuiltValueField(wireName: r'offering_id')
  String get offeringId;

  @BuiltValueField(wireName: r'responded_at')
  DateTime get respondedAt;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  /// Whether the released seat was offered to the next eligible position (decline only); the next learner is never disclosed
  @BuiltValueField(wireName: r'seat_reoffered')
  bool get seatReoffered;

  @BuiltValueField(wireName: r'enrolled')
  bool get enrolled;

  @BuiltValueField(wireName: r'reserved')
  bool get reserved;

  WaitlistOfferResponseResultDto._();

  factory WaitlistOfferResponseResultDto([
    void updates(WaitlistOfferResponseResultDtoBuilder b),
  ]) = _$WaitlistOfferResponseResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(WaitlistOfferResponseResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<WaitlistOfferResponseResultDto> get serializer =>
      _$WaitlistOfferResponseResultDtoSerializer();
}

class _$WaitlistOfferResponseResultDtoSerializer
    implements PrimitiveSerializer<WaitlistOfferResponseResultDto> {
  @override
  final Iterable<Type> types = const [
    WaitlistOfferResponseResultDto,
    _$WaitlistOfferResponseResultDto,
  ];

  @override
  final String wireName = r'WaitlistOfferResponseResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    WaitlistOfferResponseResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(WaitlistOfferResponseResultDtoStatusEnum),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
    yield r'offer_id';
    yield serializers.serialize(
      object.offerId,
      specifiedType: const FullType(String),
    );
    yield r'offering_id';
    yield serializers.serialize(
      object.offeringId,
      specifiedType: const FullType(String),
    );
    yield r'responded_at';
    yield serializers.serialize(
      object.respondedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'seat_reoffered';
    yield serializers.serialize(
      object.seatReoffered,
      specifiedType: const FullType(bool),
    );
    yield r'enrolled';
    yield serializers.serialize(
      object.enrolled,
      specifiedType: const FullType(bool),
    );
    yield r'reserved';
    yield serializers.serialize(
      object.reserved,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    WaitlistOfferResponseResultDto object, {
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
    required WaitlistOfferResponseResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      WaitlistOfferResponseResultDtoStatusEnum,
                    ),
                  )
                  as WaitlistOfferResponseResultDtoStatusEnum;
          result.status = valueDes;
          break;
        case r'replayed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.replayed = valueDes;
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
        case r'offering_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.offeringId = valueDes;
          break;
        case r'responded_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.respondedAt = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        case r'seat_reoffered':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.seatReoffered = valueDes;
          break;
        case r'enrolled':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.enrolled = valueDes;
          break;
        case r'reserved':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.reserved = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  WaitlistOfferResponseResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = WaitlistOfferResponseResultDtoBuilder();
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

class WaitlistOfferResponseResultDtoStatusEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'accepted')
  static const WaitlistOfferResponseResultDtoStatusEnum accepted =
      _$waitlistOfferResponseResultDtoStatusEnum_accepted;
  @BuiltValueEnumConst(wireName: r'declined')
  static const WaitlistOfferResponseResultDtoStatusEnum declined =
      _$waitlistOfferResponseResultDtoStatusEnum_declined;

  static Serializer<WaitlistOfferResponseResultDtoStatusEnum> get serializer =>
      _$waitlistOfferResponseResultDtoStatusEnumSerializer;

  const WaitlistOfferResponseResultDtoStatusEnum._(String name) : super(name);

  static BuiltSet<WaitlistOfferResponseResultDtoStatusEnum> get values =>
      _$waitlistOfferResponseResultDtoStatusEnumValues;
  static WaitlistOfferResponseResultDtoStatusEnum valueOf(String name) =>
      _$waitlistOfferResponseResultDtoStatusEnumValueOf(name);
}
