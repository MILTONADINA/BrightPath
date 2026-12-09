//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/received_disclosure_page_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'counseling_disclosures_received_controller_list_received200_response.g.dart';

/// CounselingDisclosuresReceivedControllerListReceived200Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class CounselingDisclosuresReceivedControllerListReceived200Response
    implements
        Built<
          CounselingDisclosuresReceivedControllerListReceived200Response,
          CounselingDisclosuresReceivedControllerListReceived200ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  ReceivedDisclosurePageDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  CounselingDisclosuresReceivedControllerListReceived200Response._();

  factory CounselingDisclosuresReceivedControllerListReceived200Response([
    void updates(
      CounselingDisclosuresReceivedControllerListReceived200ResponseBuilder b,
    ),
  ]) = _$CounselingDisclosuresReceivedControllerListReceived200Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    CounselingDisclosuresReceivedControllerListReceived200ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<
    CounselingDisclosuresReceivedControllerListReceived200Response
  >
  get serializer =>
      _$CounselingDisclosuresReceivedControllerListReceived200ResponseSerializer();
}

class _$CounselingDisclosuresReceivedControllerListReceived200ResponseSerializer
    implements
        PrimitiveSerializer<
          CounselingDisclosuresReceivedControllerListReceived200Response
        > {
  @override
  final Iterable<Type> types = const [
    CounselingDisclosuresReceivedControllerListReceived200Response,
    _$CounselingDisclosuresReceivedControllerListReceived200Response,
  ];

  @override
  final String wireName =
      r'CounselingDisclosuresReceivedControllerListReceived200Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CounselingDisclosuresReceivedControllerListReceived200Response object, {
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
      specifiedType: const FullType(ReceivedDisclosurePageDto),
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
    CounselingDisclosuresReceivedControllerListReceived200Response object, {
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
    required CounselingDisclosuresReceivedControllerListReceived200ResponseBuilder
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
                    specifiedType: const FullType(ReceivedDisclosurePageDto),
                  )
                  as ReceivedDisclosurePageDto;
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
  CounselingDisclosuresReceivedControllerListReceived200Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        CounselingDisclosuresReceivedControllerListReceived200ResponseBuilder();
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
