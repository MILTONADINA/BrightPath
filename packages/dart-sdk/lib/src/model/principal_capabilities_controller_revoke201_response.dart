//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/principal_grant_row_view.dart';
import 'package:brightpath_api/src/model/bright_path_response_meta.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'principal_capabilities_controller_revoke201_response.g.dart';

/// PrincipalCapabilitiesControllerRevoke201Response
///
/// Properties:
/// * [success]
/// * [data]
/// * [message]
/// * [meta]
@BuiltValue()
abstract class PrincipalCapabilitiesControllerRevoke201Response
    implements
        Built<
          PrincipalCapabilitiesControllerRevoke201Response,
          PrincipalCapabilitiesControllerRevoke201ResponseBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  @BuiltValueField(wireName: r'data')
  PrincipalGrantRowView get data;

  @BuiltValueField(wireName: r'message')
  String? get message;

  @BuiltValueField(wireName: r'meta')
  BrightPathResponseMeta? get meta;

  PrincipalCapabilitiesControllerRevoke201Response._();

  factory PrincipalCapabilitiesControllerRevoke201Response([
    void updates(PrincipalCapabilitiesControllerRevoke201ResponseBuilder b),
  ]) = _$PrincipalCapabilitiesControllerRevoke201Response;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(
    PrincipalCapabilitiesControllerRevoke201ResponseBuilder b,
  ) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrincipalCapabilitiesControllerRevoke201Response>
  get serializer =>
      _$PrincipalCapabilitiesControllerRevoke201ResponseSerializer();
}

class _$PrincipalCapabilitiesControllerRevoke201ResponseSerializer
    implements
        PrimitiveSerializer<PrincipalCapabilitiesControllerRevoke201Response> {
  @override
  final Iterable<Type> types = const [
    PrincipalCapabilitiesControllerRevoke201Response,
    _$PrincipalCapabilitiesControllerRevoke201Response,
  ];

  @override
  final String wireName = r'PrincipalCapabilitiesControllerRevoke201Response';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrincipalCapabilitiesControllerRevoke201Response object, {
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
      specifiedType: const FullType(PrincipalGrantRowView),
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
    PrincipalCapabilitiesControllerRevoke201Response object, {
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
    required PrincipalCapabilitiesControllerRevoke201ResponseBuilder result,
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
                    specifiedType: const FullType(PrincipalGrantRowView),
                  )
                  as PrincipalGrantRowView;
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
  PrincipalCapabilitiesControllerRevoke201Response deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrincipalCapabilitiesControllerRevoke201ResponseBuilder();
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
