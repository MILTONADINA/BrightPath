//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/evidence_hold_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'evidence_hold_controller_place200_response.g.dart';

/// EvidenceHoldControllerPlace200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class EvidenceHoldControllerPlace200Response
    implements
        Built<
          EvidenceHoldControllerPlace200Response,
          EvidenceHoldControllerPlace200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  EvidenceHoldResponseDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  EvidenceHoldControllerPlace200Response._();

  factory EvidenceHoldControllerPlace200Response([
    void updates(EvidenceHoldControllerPlace200ResponseBuilder b),
  ]) = _$EvidenceHoldControllerPlace200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(EvidenceHoldControllerPlace200ResponseBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<EvidenceHoldControllerPlace200Response> get serializer =>
      _$EvidenceHoldControllerPlace200ResponseSerializer();
}

class _$EvidenceHoldControllerPlace200ResponseSerializer
    implements PrimitiveSerializer<EvidenceHoldControllerPlace200Response> {
  @override
  final Iterable<Type> types = const [
    EvidenceHoldControllerPlace200Response,
    _$EvidenceHoldControllerPlace200Response,
  ];

  @override
  final String wireName = r'EvidenceHoldControllerPlace200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    EvidenceHoldControllerPlace200Response object, {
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
      specifiedType: const FullType(EvidenceHoldResponseDto),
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
    EvidenceHoldControllerPlace200Response object, {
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
    required EvidenceHoldControllerPlace200ResponseBuilder result,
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
                    specifiedType: const FullType(EvidenceHoldResponseDto),
                  )
                  as EvidenceHoldResponseDto;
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
  EvidenceHoldControllerPlace200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = EvidenceHoldControllerPlace200ResponseBuilder();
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
