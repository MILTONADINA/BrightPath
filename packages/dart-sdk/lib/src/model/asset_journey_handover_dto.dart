//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_journey_handover_dto.g.dart';

/// AssetJourneyHandoverDto
///
/// Properties:
/// * [organizationId]
/// * [handoverId] - Stable handover id; a retry reuses it
/// * [reservationId]
@BuiltValue()
abstract class AssetJourneyHandoverDto
    implements Built<AssetJourneyHandoverDto, AssetJourneyHandoverDtoBuilder> {
  @BuiltValueField(wireName: r'organizationId')
  String get organizationId;

  /// Stable handover id; a retry reuses it
  @BuiltValueField(wireName: r'handoverId')
  String get handoverId;

  @BuiltValueField(wireName: r'reservationId')
  String get reservationId;

  AssetJourneyHandoverDto._();

  factory AssetJourneyHandoverDto([
    void updates(AssetJourneyHandoverDtoBuilder b),
  ]) = _$AssetJourneyHandoverDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetJourneyHandoverDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetJourneyHandoverDto> get serializer =>
      _$AssetJourneyHandoverDtoSerializer();
}

class _$AssetJourneyHandoverDtoSerializer
    implements PrimitiveSerializer<AssetJourneyHandoverDto> {
  @override
  final Iterable<Type> types = const [
    AssetJourneyHandoverDto,
    _$AssetJourneyHandoverDto,
  ];

  @override
  final String wireName = r'AssetJourneyHandoverDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetJourneyHandoverDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organizationId';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'handoverId';
    yield serializers.serialize(
      object.handoverId,
      specifiedType: const FullType(String),
    );
    yield r'reservationId';
    yield serializers.serialize(
      object.reservationId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetJourneyHandoverDto object, {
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
    required AssetJourneyHandoverDtoBuilder result,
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
        case r'handoverId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.handoverId = valueDes;
          break;
        case r'reservationId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reservationId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetJourneyHandoverDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetJourneyHandoverDtoBuilder();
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
