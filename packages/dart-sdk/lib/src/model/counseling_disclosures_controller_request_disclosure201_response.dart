//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/disclosure_request_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'counseling_disclosures_controller_request_disclosure201_response.g.dart';

/// CounselingDisclosuresControllerRequestDisclosure201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class CounselingDisclosuresControllerRequestDisclosure201Response
    implements
        Built<
          CounselingDisclosuresControllerRequestDisclosure201Response,
          CounselingDisclosuresControllerRequestDisclosure201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  DisclosureRequestDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  CounselingDisclosuresControllerRequestDisclosure201Response._();

  factory CounselingDisclosuresControllerRequestDisclosure201Response([
    void updates(
      CounselingDisclosuresControllerRequestDisclosure201ResponseBuilder b,
    ),
  ]) = _$CounselingDisclosuresControllerRequestDisclosure201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    CounselingDisclosuresControllerRequestDisclosure201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CounselingDisclosuresControllerRequestDisclosure201Response>
  get serializer =>
      _$CounselingDisclosuresControllerRequestDisclosure201ResponseSerializer();
}

class _$CounselingDisclosuresControllerRequestDisclosure201ResponseSerializer
    implements
        PrimitiveSerializer<
          CounselingDisclosuresControllerRequestDisclosure201Response
        > {
  @override
  final Iterable<Type> types = const [
    CounselingDisclosuresControllerRequestDisclosure201Response,
    _$CounselingDisclosuresControllerRequestDisclosure201Response,
  ];

  @override
  final String wireName =
      r'CounselingDisclosuresControllerRequestDisclosure201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CounselingDisclosuresControllerRequestDisclosure201Response object, {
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
      specifiedType: const FullType(DisclosureRequestDto),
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
    CounselingDisclosuresControllerRequestDisclosure201Response object, {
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
    required CounselingDisclosuresControllerRequestDisclosure201ResponseBuilder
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
                    specifiedType: const FullType(DisclosureRequestDto),
                  )
                  as DisclosureRequestDto;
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
  CounselingDisclosuresControllerRequestDisclosure201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        CounselingDisclosuresControllerRequestDisclosure201ResponseBuilder();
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
