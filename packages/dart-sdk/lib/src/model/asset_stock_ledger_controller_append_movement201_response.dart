//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/asset_stock_movement_result_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_ledger_controller_append_movement201_response.g.dart';

/// AssetStockLedgerControllerAppendMovement201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class AssetStockLedgerControllerAppendMovement201Response
    implements
        Built<
          AssetStockLedgerControllerAppendMovement201Response,
          AssetStockLedgerControllerAppendMovement201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  AssetStockMovementResultDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  AssetStockLedgerControllerAppendMovement201Response._();

  factory AssetStockLedgerControllerAppendMovement201Response([
    void updates(AssetStockLedgerControllerAppendMovement201ResponseBuilder b),
  ]) = _$AssetStockLedgerControllerAppendMovement201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    AssetStockLedgerControllerAppendMovement201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockLedgerControllerAppendMovement201Response>
  get serializer =>
      _$AssetStockLedgerControllerAppendMovement201ResponseSerializer();
}

class _$AssetStockLedgerControllerAppendMovement201ResponseSerializer
    implements
        PrimitiveSerializer<
          AssetStockLedgerControllerAppendMovement201Response
        > {
  @override
  final Iterable<Type> types = const [
    AssetStockLedgerControllerAppendMovement201Response,
    _$AssetStockLedgerControllerAppendMovement201Response,
  ];

  @override
  final String wireName =
      r'AssetStockLedgerControllerAppendMovement201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockLedgerControllerAppendMovement201Response object, {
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
      specifiedType: const FullType(AssetStockMovementResultDto),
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
    AssetStockLedgerControllerAppendMovement201Response object, {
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
    required AssetStockLedgerControllerAppendMovement201ResponseBuilder result,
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
                    specifiedType: const FullType(AssetStockMovementResultDto),
                  )
                  as AssetStockMovementResultDto;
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
  AssetStockLedgerControllerAppendMovement201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetStockLedgerControllerAppendMovement201ResponseBuilder();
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
