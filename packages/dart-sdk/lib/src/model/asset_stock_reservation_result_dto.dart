//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/asset_stock_reservation_row_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_reservation_result_dto.g.dart';

/// AssetStockReservationResultDto
///
/// Properties:
/// * [reservation]
/// * [replayed] - True when an earlier intent_id was replayed
@BuiltValue()
abstract class AssetStockReservationResultDto
    implements
        Built<
          AssetStockReservationResultDto,
          AssetStockReservationResultDtoBuilder
        > {
  @BuiltValueField(wireName: r'reservation')
  AssetStockReservationRowDto get reservation;

  /// True when an earlier intent_id was replayed
  @BuiltValueField(wireName: r'replayed')
  bool get replayed;

  AssetStockReservationResultDto._();

  factory AssetStockReservationResultDto([
    void updates(AssetStockReservationResultDtoBuilder b),
  ]) = _$AssetStockReservationResultDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssetStockReservationResultDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockReservationResultDto> get serializer =>
      _$AssetStockReservationResultDtoSerializer();
}

class _$AssetStockReservationResultDtoSerializer
    implements PrimitiveSerializer<AssetStockReservationResultDto> {
  @override
  final Iterable<Type> types = const [
    AssetStockReservationResultDto,
    _$AssetStockReservationResultDto,
  ];

  @override
  final String wireName = r'AssetStockReservationResultDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockReservationResultDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'reservation';
    yield serializers.serialize(
      object.reservation,
      specifiedType: const FullType(AssetStockReservationRowDto),
    );
    yield r'replayed';
    yield serializers.serialize(
      object.replayed,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetStockReservationResultDto object, {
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
    required AssetStockReservationResultDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'reservation':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(AssetStockReservationRowDto),
                  )
                  as AssetStockReservationRowDto;
          result.reservation.replace(valueDes);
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetStockReservationResultDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetStockReservationResultDtoBuilder();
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
