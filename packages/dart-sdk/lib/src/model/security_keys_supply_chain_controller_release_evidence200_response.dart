//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/security_keys_release_evidence_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'security_keys_supply_chain_controller_release_evidence200_response.g.dart';

/// SecurityKeysSupplyChainControllerReleaseEvidence200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class SecurityKeysSupplyChainControllerReleaseEvidence200Response
    implements
        Built<
          SecurityKeysSupplyChainControllerReleaseEvidence200Response,
          SecurityKeysSupplyChainControllerReleaseEvidence200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  SecurityKeysReleaseEvidenceDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  SecurityKeysSupplyChainControllerReleaseEvidence200Response._();

  factory SecurityKeysSupplyChainControllerReleaseEvidence200Response([
    void updates(
      SecurityKeysSupplyChainControllerReleaseEvidence200ResponseBuilder b,
    ),
  ]) = _$SecurityKeysSupplyChainControllerReleaseEvidence200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    SecurityKeysSupplyChainControllerReleaseEvidence200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SecurityKeysSupplyChainControllerReleaseEvidence200Response>
  get serializer =>
      _$SecurityKeysSupplyChainControllerReleaseEvidence200ResponseSerializer();
}

class _$SecurityKeysSupplyChainControllerReleaseEvidence200ResponseSerializer
    implements
        PrimitiveSerializer<
          SecurityKeysSupplyChainControllerReleaseEvidence200Response
        > {
  @override
  final Iterable<Type> types = const [
    SecurityKeysSupplyChainControllerReleaseEvidence200Response,
    _$SecurityKeysSupplyChainControllerReleaseEvidence200Response,
  ];

  @override
  final String wireName =
      r'SecurityKeysSupplyChainControllerReleaseEvidence200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SecurityKeysSupplyChainControllerReleaseEvidence200Response object, {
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
      specifiedType: const FullType(SecurityKeysReleaseEvidenceDto),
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
    SecurityKeysSupplyChainControllerReleaseEvidence200Response object, {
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
    required SecurityKeysSupplyChainControllerReleaseEvidence200ResponseBuilder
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
                      SecurityKeysReleaseEvidenceDto,
                    ),
                  )
                  as SecurityKeysReleaseEvidenceDto;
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
  SecurityKeysSupplyChainControllerReleaseEvidence200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        SecurityKeysSupplyChainControllerReleaseEvidence200ResponseBuilder();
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
