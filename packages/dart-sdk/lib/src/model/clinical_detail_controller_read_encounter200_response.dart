//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/clinical_detail_encounter_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'clinical_detail_controller_read_encounter200_response.g.dart';

/// ClinicalDetailControllerReadEncounter200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class ClinicalDetailControllerReadEncounter200Response
    implements
        Built<
          ClinicalDetailControllerReadEncounter200Response,
          ClinicalDetailControllerReadEncounter200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  ClinicalDetailEncounterDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  ClinicalDetailControllerReadEncounter200Response._();

  factory ClinicalDetailControllerReadEncounter200Response([
    void updates(ClinicalDetailControllerReadEncounter200ResponseBuilder b),
  ]) = _$ClinicalDetailControllerReadEncounter200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    ClinicalDetailControllerReadEncounter200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClinicalDetailControllerReadEncounter200Response>
  get serializer =>
      _$ClinicalDetailControllerReadEncounter200ResponseSerializer();
}

class _$ClinicalDetailControllerReadEncounter200ResponseSerializer
    implements
        PrimitiveSerializer<ClinicalDetailControllerReadEncounter200Response> {
  @override
  final Iterable<Type> types = const [
    ClinicalDetailControllerReadEncounter200Response,
    _$ClinicalDetailControllerReadEncounter200Response,
  ];

  @override
  final String wireName = r'ClinicalDetailControllerReadEncounter200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClinicalDetailControllerReadEncounter200Response object, {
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
      specifiedType: const FullType(ClinicalDetailEncounterDto),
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
    ClinicalDetailControllerReadEncounter200Response object, {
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
    required ClinicalDetailControllerReadEncounter200ResponseBuilder result,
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
                    specifiedType: const FullType(ClinicalDetailEncounterDto),
                  )
                  as ClinicalDetailEncounterDto;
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
  ClinicalDetailControllerReadEncounter200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClinicalDetailControllerReadEncounter200ResponseBuilder();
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
