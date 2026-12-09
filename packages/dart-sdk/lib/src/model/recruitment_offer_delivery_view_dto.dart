//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'recruitment_offer_delivery_view_dto.g.dart';

/// RecruitmentOfferDeliveryViewDto
///
/// Properties:
/// * [id]
/// * [channel] - Notification channel name as configured for the adapter.
/// * [state]
/// * [receiptId]
/// * [recordedAt]
@BuiltValue()
abstract class RecruitmentOfferDeliveryViewDto
    implements
        Built<
          RecruitmentOfferDeliveryViewDto,
          RecruitmentOfferDeliveryViewDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  /// Notification channel name as configured for the adapter.
  @BuiltValueField(wireName: r'channel')
  String get channel;

  @BuiltValueField(wireName: r'state')
  RecruitmentOfferDeliveryViewDtoStateEnum get state;
  // enum stateEnum {  delivered,  failed,  };

  @BuiltValueField(wireName: r'receipt_id')
  String? get receiptId;

  @BuiltValueField(wireName: r'recorded_at')
  DateTime get recordedAt;

  RecruitmentOfferDeliveryViewDto._();

  factory RecruitmentOfferDeliveryViewDto([
    void updates(RecruitmentOfferDeliveryViewDtoBuilder b),
  ]) = _$RecruitmentOfferDeliveryViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RecruitmentOfferDeliveryViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RecruitmentOfferDeliveryViewDto> get serializer =>
      _$RecruitmentOfferDeliveryViewDtoSerializer();
}

class _$RecruitmentOfferDeliveryViewDtoSerializer
    implements PrimitiveSerializer<RecruitmentOfferDeliveryViewDto> {
  @override
  final Iterable<Type> types = const [
    RecruitmentOfferDeliveryViewDto,
    _$RecruitmentOfferDeliveryViewDto,
  ];

  @override
  final String wireName = r'RecruitmentOfferDeliveryViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RecruitmentOfferDeliveryViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'channel';
    yield serializers.serialize(
      object.channel,
      specifiedType: const FullType(String),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(RecruitmentOfferDeliveryViewDtoStateEnum),
    );
    yield r'receipt_id';
    yield object.receiptId == null
        ? null
        : serializers.serialize(
            object.receiptId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'recorded_at';
    yield serializers.serialize(
      object.recordedAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RecruitmentOfferDeliveryViewDto object, {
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
    required RecruitmentOfferDeliveryViewDtoBuilder result,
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
        case r'channel':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.channel = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      RecruitmentOfferDeliveryViewDtoStateEnum,
                    ),
                  )
                  as RecruitmentOfferDeliveryViewDtoStateEnum;
          result.state = valueDes;
          break;
        case r'receipt_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.receiptId = valueDes;
          break;
        case r'recorded_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.recordedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RecruitmentOfferDeliveryViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RecruitmentOfferDeliveryViewDtoBuilder();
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

class RecruitmentOfferDeliveryViewDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'delivered')
  static const RecruitmentOfferDeliveryViewDtoStateEnum delivered =
      _$recruitmentOfferDeliveryViewDtoStateEnum_delivered;
  @BuiltValueEnumConst(wireName: r'failed')
  static const RecruitmentOfferDeliveryViewDtoStateEnum failed =
      _$recruitmentOfferDeliveryViewDtoStateEnum_failed;

  static Serializer<RecruitmentOfferDeliveryViewDtoStateEnum> get serializer =>
      _$recruitmentOfferDeliveryViewDtoStateEnumSerializer;

  const RecruitmentOfferDeliveryViewDtoStateEnum._(String name) : super(name);

  static BuiltSet<RecruitmentOfferDeliveryViewDtoStateEnum> get values =>
      _$recruitmentOfferDeliveryViewDtoStateEnumValues;
  static RecruitmentOfferDeliveryViewDtoStateEnum valueOf(String name) =>
      _$recruitmentOfferDeliveryViewDtoStateEnumValueOf(name);
}
