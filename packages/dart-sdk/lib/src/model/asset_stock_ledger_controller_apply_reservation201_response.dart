//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/asset_stock_reservation_result_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_ledger_controller_apply_reservation201_response.g.dart';

/// AssetStockLedgerControllerApplyReservation201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class AssetStockLedgerControllerApplyReservation201Response
    implements
        Built<
          AssetStockLedgerControllerApplyReservation201Response,
          AssetStockLedgerControllerApplyReservation201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  AssetStockReservationResultDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  AssetStockLedgerControllerApplyReservation201Response._();

  factory AssetStockLedgerControllerApplyReservation201Response([
    void updates(
      AssetStockLedgerControllerApplyReservation201ResponseBuilder b,
    ),
  ]) = _$AssetStockLedgerControllerApplyReservation201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    AssetStockLedgerControllerApplyReservation201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockLedgerControllerApplyReservation201Response>
  get serializer =>
      _$AssetStockLedgerControllerApplyReservation201ResponseSerializer();
}

class _$AssetStockLedgerControllerApplyReservation201ResponseSerializer
    implements
        PrimitiveSerializer<
          AssetStockLedgerControllerApplyReservation201Response
        > {
  @override
  final Iterable<Type> types = const [
    AssetStockLedgerControllerApplyReservation201Response,
    _$AssetStockLedgerControllerApplyReservation201Response,
  ];

  @override
  final String wireName =
      r'AssetStockLedgerControllerApplyReservation201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockLedgerControllerApplyReservation201Response object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(AssetStockReservationResultDto),
    );
    if (object.message != null) {
      yield r'message';
      yield serializers.serialize(
        object.message,
        specifiedType: const FullType(String),
      );
    }
    if (object.meta != null) {
      yield r'meta';
      yield serializers.serialize(
        object.meta,
        specifiedType: const FullType(BrightPathResponseMeta),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    AssetStockLedgerControllerApplyReservation201Response object, {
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
    required AssetStockLedgerControllerApplyReservation201ResponseBuilder
    result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      AssetStockReservationResultDto,
                    ),
                  )
                  as AssetStockReservationResultDto;
          result.data.replace(valueDes);
          break;
        case r'message':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.message = valueDes;
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BrightPathResponseMeta),
                  )
                  as BrightPathResponseMeta;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssetStockLedgerControllerApplyReservation201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        AssetStockLedgerControllerApplyReservation201ResponseBuilder();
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
