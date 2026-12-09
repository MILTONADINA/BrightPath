//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'admissions_capacity_reservation_summary_dto.g.dart';

/// AdmissionsCapacityReservationSummaryDto
///
/// Properties:
/// * [id]
/// * [offerId]
/// * [state]
/// * [expiresAt]
/// * [releasedAt]
@BuiltValue()
abstract class AdmissionsCapacityReservationSummaryDto
    implements
        Built<
          AdmissionsCapacityReservationSummaryDto,
          AdmissionsCapacityReservationSummaryDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'offer_id')
  String get offerId;

  @BuiltValueField(wireName: r'state')
  AdmissionsCapacityReservationSummaryDtoStateEnum get state;
  // enum stateEnum {  RESERVED,  RELEASED,  EXPIRED,  };

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  @BuiltValueField(wireName: r'released_at')
  DateTime? get releasedAt;

  AdmissionsCapacityReservationSummaryDto._();

  factory AdmissionsCapacityReservationSummaryDto([
    void updates(AdmissionsCapacityReservationSummaryDtoBuilder b),
  ]) = _$AdmissionsCapacityReservationSummaryDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AdmissionsCapacityReservationSummaryDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AdmissionsCapacityReservationSummaryDto> get serializer =>
      _$AdmissionsCapacityReservationSummaryDtoSerializer();
}

class _$AdmissionsCapacityReservationSummaryDtoSerializer
    implements PrimitiveSerializer<AdmissionsCapacityReservationSummaryDto> {
  @override
  final Iterable<Type> types = const [
    AdmissionsCapacityReservationSummaryDto,
    _$AdmissionsCapacityReservationSummaryDto,
  ];

  @override
  final String wireName = r'AdmissionsCapacityReservationSummaryDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AdmissionsCapacityReservationSummaryDto object, {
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
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        AdmissionsCapacityReservationSummaryDtoStateEnum,
      ),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'released_at';
    yield object.releasedAt == null
        ? null
        : serializers.serialize(
            object.releasedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    AdmissionsCapacityReservationSummaryDto object, {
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
    required AdmissionsCapacityReservationSummaryDtoBuilder result,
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
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AdmissionsCapacityReservationSummaryDtoStateEnum,
                    ),
                  )
                  as AdmissionsCapacityReservationSummaryDtoStateEnum;
          result.state = valueDes;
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
        case r'released_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.releasedAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AdmissionsCapacityReservationSummaryDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AdmissionsCapacityReservationSummaryDtoBuilder();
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

class AdmissionsCapacityReservationSummaryDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'RESERVED')
  static const AdmissionsCapacityReservationSummaryDtoStateEnum RESERVED =
      _$admissionsCapacityReservationSummaryDtoStateEnum_RESERVED;
  @BuiltValueEnumConst(wireName: r'RELEASED')
  static const AdmissionsCapacityReservationSummaryDtoStateEnum RELEASED =
      _$admissionsCapacityReservationSummaryDtoStateEnum_RELEASED;
  @BuiltValueEnumConst(wireName: r'EXPIRED')
  static const AdmissionsCapacityReservationSummaryDtoStateEnum EXPIRED =
      _$admissionsCapacityReservationSummaryDtoStateEnum_EXPIRED;

  static Serializer<AdmissionsCapacityReservationSummaryDtoStateEnum>
  get serializer =>
      _$admissionsCapacityReservationSummaryDtoStateEnumSerializer;

  const AdmissionsCapacityReservationSummaryDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<AdmissionsCapacityReservationSummaryDtoStateEnum>
  get values => _$admissionsCapacityReservationSummaryDtoStateEnumValues;
  static AdmissionsCapacityReservationSummaryDtoStateEnum valueOf(
    String name,
  ) => _$admissionsCapacityReservationSummaryDtoStateEnumValueOf(name);
}
