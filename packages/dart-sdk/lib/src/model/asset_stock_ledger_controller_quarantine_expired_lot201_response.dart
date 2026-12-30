//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/asset_stock_expired_lot_quarantine_result_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_ledger_controller_quarantine_expired_lot201_response.g.dart';

/// AssetStockLedgerControllerQuarantineExpiredLot201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class AssetStockLedgerControllerQuarantineExpiredLot201Response
    implements
        Built<AssetStockLedgerControllerQuarantineExpiredLot201Response,
            AssetStockLedgerControllerQuarantineExpiredLot201ResponseBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  AssetStockExpiredLotQuarantineResultDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  AssetStockLedgerControllerQuarantineExpiredLot201Response._();

  factory AssetStockLedgerControllerQuarantineExpiredLot201Response(
          [void updates(
              AssetStockLedgerControllerQuarantineExpiredLot201ResponseBuilder
                  b)]) =
      _$AssetStockLedgerControllerQuarantineExpiredLot201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          AssetStockLedgerControllerQuarantineExpiredLot201ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockLedgerControllerQuarantineExpiredLot201Response>
      get serializer =>
          _$AssetStockLedgerControllerQuarantineExpiredLot201ResponseSerializer();
}

class _$AssetStockLedgerControllerQuarantineExpiredLot201ResponseSerializer
    implements
        PrimitiveSerializer<
            AssetStockLedgerControllerQuarantineExpiredLot201Response> {
  @override
  final Iterable<Type> types = const [
    AssetStockLedgerControllerQuarantineExpiredLot201Response,
    _$AssetStockLedgerControllerQuarantineExpiredLot201Response
  ];

  @override
  final String wireName =
      r'AssetStockLedgerControllerQuarantineExpiredLot201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockLedgerControllerQuarantineExpiredLot201Response object, {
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
      specifiedType: const FullType(AssetStockExpiredLotQuarantineResultDto),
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
    AssetStockLedgerControllerQuarantineExpiredLot201Response object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required AssetStockLedgerControllerQuarantineExpiredLot201ResponseBuilder
        result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.success = valueDes;
          break;
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType:
                const FullType(AssetStockExpiredLotQuarantineResultDto),
          ) as AssetStockExpiredLotQuarantineResultDto;
          result.data.replace(valueDes);
          break;
        case r'message':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.message = valueDes;
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BrightPathResponseMeta),
          ) as BrightPathResponseMeta;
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
  AssetStockLedgerControllerQuarantineExpiredLot201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        AssetStockLedgerControllerQuarantineExpiredLot201ResponseBuilder();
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
