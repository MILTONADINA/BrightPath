//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/handover_authority_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'transport_handover_authorities_controller_issue201_response.g.dart';

/// TransportHandoverAuthoritiesControllerIssue201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class TransportHandoverAuthoritiesControllerIssue201Response
    implements
        Built<TransportHandoverAuthoritiesControllerIssue201Response,
            TransportHandoverAuthoritiesControllerIssue201ResponseBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  HandoverAuthorityDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  TransportHandoverAuthoritiesControllerIssue201Response._();

  factory TransportHandoverAuthoritiesControllerIssue201Response(
      [void updates(
          TransportHandoverAuthoritiesControllerIssue201ResponseBuilder
              b)]) = _$TransportHandoverAuthoritiesControllerIssue201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          TransportHandoverAuthoritiesControllerIssue201ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TransportHandoverAuthoritiesControllerIssue201Response>
      get serializer =>
          _$TransportHandoverAuthoritiesControllerIssue201ResponseSerializer();
}

class _$TransportHandoverAuthoritiesControllerIssue201ResponseSerializer
    implements
        PrimitiveSerializer<
            TransportHandoverAuthoritiesControllerIssue201Response> {
  @override
  final Iterable<Type> types = const [
    TransportHandoverAuthoritiesControllerIssue201Response,
    _$TransportHandoverAuthoritiesControllerIssue201Response
  ];

  @override
  final String wireName =
      r'TransportHandoverAuthoritiesControllerIssue201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TransportHandoverAuthoritiesControllerIssue201Response object, {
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
      specifiedType: const FullType(HandoverAuthorityDto),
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
    TransportHandoverAuthoritiesControllerIssue201Response object, {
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
    required TransportHandoverAuthoritiesControllerIssue201ResponseBuilder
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
            specifiedType: const FullType(HandoverAuthorityDto),
          ) as HandoverAuthorityDto;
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
  TransportHandoverAuthoritiesControllerIssue201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result =
        TransportHandoverAuthoritiesControllerIssue201ResponseBuilder();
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
