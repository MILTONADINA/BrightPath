//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:brightpath_api/src/model/school_capability_grant_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'school_capability_grants_controller_grant201_response.g.dart';

/// SchoolCapabilityGrantsControllerGrant201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class SchoolCapabilityGrantsControllerGrant201Response
    implements
        Built<SchoolCapabilityGrantsControllerGrant201Response,
            SchoolCapabilityGrantsControllerGrant201ResponseBuilder> {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  SchoolCapabilityGrantDto get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  SchoolCapabilityGrantsControllerGrant201Response._();

  factory SchoolCapabilityGrantsControllerGrant201Response(
          [void updates(
              SchoolCapabilityGrantsControllerGrant201ResponseBuilder b)]) =
      _$SchoolCapabilityGrantsControllerGrant201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
          SchoolCapabilityGrantsControllerGrant201ResponseBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SchoolCapabilityGrantsControllerGrant201Response>
      get serializer =>
          _$SchoolCapabilityGrantsControllerGrant201ResponseSerializer();
}

class _$SchoolCapabilityGrantsControllerGrant201ResponseSerializer
    implements
        PrimitiveSerializer<SchoolCapabilityGrantsControllerGrant201Response> {
  @override
  final Iterable<Type> types = const [
    SchoolCapabilityGrantsControllerGrant201Response,
    _$SchoolCapabilityGrantsControllerGrant201Response
  ];

  @override
  final String wireName = r'SchoolCapabilityGrantsControllerGrant201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SchoolCapabilityGrantsControllerGrant201Response object, {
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
      specifiedType: const FullType(SchoolCapabilityGrantDto),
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
    SchoolCapabilityGrantsControllerGrant201Response object, {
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
    required SchoolCapabilityGrantsControllerGrant201ResponseBuilder result,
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
            specifiedType: const FullType(SchoolCapabilityGrantDto),
          ) as SchoolCapabilityGrantDto;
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
  SchoolCapabilityGrantsControllerGrant201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SchoolCapabilityGrantsControllerGrant201ResponseBuilder();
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
