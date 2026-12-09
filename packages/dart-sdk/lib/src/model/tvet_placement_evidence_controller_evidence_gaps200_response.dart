//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/tvet_placement_evidence_gaps_response_dto.dart';
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_placement_evidence_controller_evidence_gaps200_response.g.dart';

/// TvetPlacementEvidenceControllerEvidenceGaps200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class TvetPlacementEvidenceControllerEvidenceGaps200Response
    implements
        Built<
          TvetPlacementEvidenceControllerEvidenceGaps200Response,
          TvetPlacementEvidenceControllerEvidenceGaps200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  TvetPlacementEvidenceGapsResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  TvetPlacementEvidenceControllerEvidenceGaps200Response._();

  factory TvetPlacementEvidenceControllerEvidenceGaps200Response([
    void updates(
      TvetPlacementEvidenceControllerEvidenceGaps200ResponseBuilder b,
    ),
  ]) = _$TvetPlacementEvidenceControllerEvidenceGaps200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    TvetPlacementEvidenceControllerEvidenceGaps200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetPlacementEvidenceControllerEvidenceGaps200Response>
  get serializer =>
      _$TvetPlacementEvidenceControllerEvidenceGaps200ResponseSerializer();
}

class _$TvetPlacementEvidenceControllerEvidenceGaps200ResponseSerializer
    implements
        PrimitiveSerializer<
          TvetPlacementEvidenceControllerEvidenceGaps200Response
        > {
  @override
  final Iterable<Type> types = const [
    TvetPlacementEvidenceControllerEvidenceGaps200Response,
    _$TvetPlacementEvidenceControllerEvidenceGaps200Response,
  ];

  @override
  final String wireName =
      r'TvetPlacementEvidenceControllerEvidenceGaps200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetPlacementEvidenceControllerEvidenceGaps200Response object, {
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
      specifiedType: const FullType(TvetPlacementEvidenceGapsResponseDto),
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
    TvetPlacementEvidenceControllerEvidenceGaps200Response object, {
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
    required TvetPlacementEvidenceControllerEvidenceGaps200ResponseBuilder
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
                      TvetPlacementEvidenceGapsResponseDto,
                    ),
                  )
                  as TvetPlacementEvidenceGapsResponseDto;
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
  TvetPlacementEvidenceControllerEvidenceGaps200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        TvetPlacementEvidenceControllerEvidenceGaps200ResponseBuilder();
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
