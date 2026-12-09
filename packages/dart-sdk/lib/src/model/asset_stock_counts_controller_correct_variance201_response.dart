//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/asset_stock_correction_result_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_stock_counts_controller_correct_variance201_response.g.dart';

/// AssetStockCountsControllerCorrectVariance201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class AssetStockCountsControllerCorrectVariance201Response
    implements
        Built<
          AssetStockCountsControllerCorrectVariance201Response,
          AssetStockCountsControllerCorrectVariance201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  AssetStockCorrectionResultDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  AssetStockCountsControllerCorrectVariance201Response._();

  factory AssetStockCountsControllerCorrectVariance201Response([
    void updates(AssetStockCountsControllerCorrectVariance201ResponseBuilder b),
  ]) = _$AssetStockCountsControllerCorrectVariance201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    AssetStockCountsControllerCorrectVariance201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetStockCountsControllerCorrectVariance201Response>
  get serializer =>
      _$AssetStockCountsControllerCorrectVariance201ResponseSerializer();
}

class _$AssetStockCountsControllerCorrectVariance201ResponseSerializer
    implements
        PrimitiveSerializer<
          AssetStockCountsControllerCorrectVariance201Response
        > {
  @override
  final Iterable<Type> types = const [
    AssetStockCountsControllerCorrectVariance201Response,
    _$AssetStockCountsControllerCorrectVariance201Response,
  ];

  @override
  final String wireName =
      r'AssetStockCountsControllerCorrectVariance201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetStockCountsControllerCorrectVariance201Response object, {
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
      specifiedType: const FullType(AssetStockCorrectionResultDto),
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
    AssetStockCountsControllerCorrectVariance201Response object, {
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
    required AssetStockCountsControllerCorrectVariance201ResponseBuilder result,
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
                      AssetStockCorrectionResultDto,
                    ),
                  )
                  as AssetStockCorrectionResultDto;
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
  AssetStockCountsControllerCorrectVariance201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        AssetStockCountsControllerCorrectVariance201ResponseBuilder();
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
