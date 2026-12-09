//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_reservation_dto.g.dart';

/// AssetJourneyReservationDto
///
/// Properties:
/// * [organizationId] - School-leaf organization id
/// * [intentId] - Stable intent id; a retry reuses it
/// * [recipientId] - Receiving principal (user id)
/// * [baseCustodyVersion] - Custody version the caller read
@BuiltValue()
abstract class AssetJourneyReservationDto
    implements
        Built<AssetJourneyReservationDto, AssetJourneyReservationDtoBuilder> {
  /// School-leaf organization id
  @BuiltValueField(wireName: r'organizationId')
  String get organizationId;

  /// Stable intent id; a retry reuses it
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Receiving principal (user id)
  @BuiltValueField(wireName: r'recipientId')
  String get recipientId;

  /// Custody version the caller read
  @BuiltValueField(wireName: r'baseCustodyVersion')
  num get baseCustodyVersion;

  AssetJourneyReservationDto._();

  factory AssetJourneyReservationDto([
    void updates(AssetJourneyReservationDtoBuilder b),
  ]) = _$AssetJourneyReservationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyReservationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyReservationDto> get serializer =>
      _$AssetJourneyReservationDtoSerializer();
}

class _$AssetJourneyReservationDtoSerializer
    implements PrimitiveSerializer<AssetJourneyReservationDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyReservationDto,
    _$AssetJourneyReservationDto,
  ];

  @override
  final String wireName = r'AssetJourneyReservationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyReservationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organizationId';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'recipientId';
    yield serializers.serialize(
      object.recipientId,
      specifiedType: const FullType(String),
    );
    yield r'baseCustodyVersion';
    yield serializers.serialize(
      object.baseCustodyVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyReservationDto object, {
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
    required AssetJourneyReservationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organizationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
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
        case r'recipientId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.recipientId = valueDes;
          break;
        case r'baseCustodyVersion':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseCustodyVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyReservationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyReservationDtoBuilder();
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
