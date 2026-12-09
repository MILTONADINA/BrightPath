//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/asset_evidence_acquisition_page_dto.dart';
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'asset_evidence_controller_acquisitions200_response.g.dart';

/// AssetEvidenceControllerAcquisitions200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class AssetEvidenceControllerAcquisitions200Response
    implements
        Built<
          AssetEvidenceControllerAcquisitions200Response,
          AssetEvidenceControllerAcquisitions200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  AssetEvidenceAcquisitionPageDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  AssetEvidenceControllerAcquisitions200Response._();

  factory AssetEvidenceControllerAcquisitions200Response([
    void updates(AssetEvidenceControllerAcquisitions200ResponseBuilder b),
  ]) = _$AssetEvidenceControllerAcquisitions200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    AssetEvidenceControllerAcquisitions200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssetEvidenceControllerAcquisitions200Response>
  get serializer =>
      _$AssetEvidenceControllerAcquisitions200ResponseSerializer();
}

class _$AssetEvidenceControllerAcquisitions200ResponseSerializer
    implements
        PrimitiveSerializer<AssetEvidenceControllerAcquisitions200Response> {
  @override
  final Iterable<Type> types = const [
    AssetEvidenceControllerAcquisitions200Response,
    _$AssetEvidenceControllerAcquisitions200Response,
  ];

  @override
  final String wireName = r'AssetEvidenceControllerAcquisitions200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssetEvidenceControllerAcquisitions200Response object, {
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
      specifiedType: const FullType(AssetEvidenceAcquisitionPageDto),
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
    AssetEvidenceControllerAcquisitions200Response object, {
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
    required AssetEvidenceControllerAcquisitions200ResponseBuilder result,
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
                      AssetEvidenceAcquisitionPageDto,
                    ),
                  )
                  as AssetEvidenceAcquisitionPageDto;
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
  AssetEvidenceControllerAcquisitions200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssetEvidenceControllerAcquisitions200ResponseBuilder();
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
